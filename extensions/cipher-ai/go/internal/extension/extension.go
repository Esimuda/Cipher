package extension

import (
	"bytes"
	"encoding/json"
	"fmt"
	"net/http"
	"strings"
	"sync"

	"extension-scaffold/internal/analyze"
	"extension-scaffold/internal/config"
	"extension-scaffold/internal/seal"
	"extension-scaffold/pkg/types"

	"github.com/flare-foundation/go-flare-common/pkg/tee/instruction"
	teetypes "github.com/flare-foundation/tee-node/pkg/types"
	teeutils "github.com/flare-foundation/tee-node/pkg/utils"

	"github.com/flare-foundation/tee-node/pkg/processorutils"
)

type Extension struct {
	mu     sync.RWMutex
	Server *http.Server

	analysisCount int
	lastOperation string
	lastJobID     string
	pingCount     int
}

// --- DO NOT MODIFY: New(), actionHandler() are boilerplate.
func New(extensionPort, signPort int) *Extension {
	e := &Extension{}

	mux := http.NewServeMux()
	mux.HandleFunc("GET /state", e.stateHandler)
	mux.HandleFunc("POST /action", e.actionHandler)

	e.Server = &http.Server{Addr: fmt.Sprintf(":%d", extensionPort), Handler: mux}
	return e
}

func (e *Extension) stateHandler(w http.ResponseWriter, r *http.Request) {
	e.mu.RLock()
	stateResponse := types.StateResponse{
		StateVersion: teeutils.ToHash(config.Version),
		State: types.State{
			AnalysisCount: e.analysisCount,
			LastOperation: e.lastOperation,
			LastJobID:     e.lastJobID,
			PingCount:     e.pingCount,
		},
	}
	e.mu.RUnlock()

	err := json.NewEncoder(w).Encode(stateResponse)
	if err != nil {
		http.Error(w, fmt.Sprintf("sending response: %v", err), http.StatusInternalServerError)
		return
	}
}

func (e *Extension) processAction(action teetypes.Action) (int, []byte) {
	dataFixed, err := processorutils.Parse[instruction.DataFixed](action.Data.Message)
	if err != nil {
		return http.StatusBadRequest, []byte(fmt.Sprintf("decoding fixed data: %v", err))
	}

	switch {
	case dataFixed.OPType == teeutils.ToHash(config.OPTypeDoc):
		return e.processDoc(action, dataFixed)

	default:
		return http.StatusNotImplemented, []byte(fmt.Sprintf(
			"unsupported op type: received %s, expected %s (%s)",
			dataFixed.OPType.Hex(), teeutils.ToHash(config.OPTypeDoc).Hex(), config.OPTypeDoc,
		))
	}
}

func (e *Extension) processDoc(action teetypes.Action, df *instruction.DataFixed) (int, []byte) {
	switch {
	case df.OPCommand == teeutils.ToHash(config.OPCommandPing):
		ar := e.processPing(action, df)
		b, _ := json.Marshal(ar)
		return http.StatusOK, b

	case df.OPCommand == teeutils.ToHash(config.OPCommandSummarize):
		ar := e.processSummarize(action, df)
		b, _ := json.Marshal(ar)
		return http.StatusOK, b

	case df.OPCommand == teeutils.ToHash(config.OPCommandAsk):
		ar := e.processAsk(action, df)
		b, _ := json.Marshal(ar)
		return http.StatusOK, b

	case df.OPCommand == teeutils.ToHash(config.OPCommandActions):
		ar := e.processActions(action, df)
		b, _ := json.Marshal(ar)
		return http.StatusOK, b

	case df.OPCommand == teeutils.ToHash(config.OPCommandCompare):
		ar := e.processCompare(action, df)
		b, _ := json.Marshal(ar)
		return http.StatusOK, b

	default:
		return http.StatusNotImplemented, []byte(fmt.Sprintf(
			"unsupported op command: received %s, expected one of [%s, %s, %s, %s, %s]",
			df.OPCommand.Hex(),
			config.OPCommandPing,
			config.OPCommandSummarize,
			config.OPCommandAsk,
			config.OPCommandActions,
			config.OPCommandCompare,
		))
	}
}

func (e *Extension) processPing(action teetypes.Action, df *instruction.DataFixed) teetypes.ActionResult {
	var req types.PingRequest
	if err := decodeJSON(df.OriginalMessage, &req); err != nil {
		return buildResult(action, df, nil, 0, fmt.Errorf("decoding request: %w", err))
	}
	if req.Nonce == "" {
		return buildResult(action, df, nil, 0, fmt.Errorf("nonce must not be empty"))
	}

	e.mu.Lock()
	e.pingCount++
	e.lastOperation = config.OPCommandPing
	e.mu.Unlock()

	resp := types.PingResponse{
		Nonce:            req.Nonce,
		Ok:               true,
		Confidential:     true,
		ExtensionVersion: config.Version,
		Message:          "Cipher FCC extension reachable inside confidential compute",
	}
	data, _ := json.Marshal(resp)
	return buildResult(action, df, data, 1, nil)
}

func (e *Extension) processSummarize(action teetypes.Action, df *instruction.DataFixed) teetypes.ActionResult {
	var req types.SummarizeRequest
	if err := decodeJSON(df.OriginalMessage, &req); err != nil {
		return buildResult(action, df, nil, 0, fmt.Errorf("decoding request: %w", err))
	}
	if err := requireJobAndCommitment(req.JobID, req.DocumentCommitment); err != nil {
		return buildResult(action, df, nil, 0, err)
	}
	if strings.TrimSpace(req.BlobRef) == "" {
		return buildResult(action, df, nil, 0, fmt.Errorf("blobRef must not be empty"))
	}
	if strings.TrimSpace(req.SealedPayloadB64) == "" {
		return buildResult(action, df, nil, 0, fmt.Errorf("sealedPayloadB64 must not be empty"))
	}
	plain, err := seal.Unseal(req.SealedPayloadB64)
	if err != nil {
		return buildResult(action, df, nil, 0, fmt.Errorf("unseal: %w", err))
	}
	analysis := analyze.Summarize(plain, req.MaxWords)
	n := e.recordAnalysis(req.JobID, config.OPCommandSummarize)
	resp := types.AnalysisResponse{
		JobID:              req.JobID,
		Operation:          config.OPCommandSummarize,
		Result:             analysis.Text,
		DocumentCommitment: req.DocumentCommitment,
		BlobRef:            req.BlobRef,
		Confidential:       true,
		ExtensionVersion:   config.Version,
		Mode:               analysis.Mode,
		Provider:           analysis.Provider,
		Model:              analysis.Model,
		AnalysisNumber:     n,
	}
	data, _ := json.Marshal(resp)
	return buildResult(action, df, data, 1, nil)
}

func (e *Extension) processAsk(action teetypes.Action, df *instruction.DataFixed) teetypes.ActionResult {
	var req types.AskRequest
	if err := decodeJSON(df.OriginalMessage, &req); err != nil {
		return buildResult(action, df, nil, 0, fmt.Errorf("decoding request: %w", err))
	}
	if err := requireJobAndCommitment(req.JobID, req.DocumentCommitment); err != nil {
		return buildResult(action, df, nil, 0, err)
	}
	if strings.TrimSpace(req.Question) == "" {
		return buildResult(action, df, nil, 0, fmt.Errorf("question must not be empty"))
	}
	if strings.TrimSpace(req.BlobRef) == "" {
		return buildResult(action, df, nil, 0, fmt.Errorf("blobRef must not be empty"))
	}
	if strings.TrimSpace(req.SealedPayloadB64) == "" {
		return buildResult(action, df, nil, 0, fmt.Errorf("sealedPayloadB64 must not be empty"))
	}
	plain, err := seal.Unseal(req.SealedPayloadB64)
	if err != nil {
		return buildResult(action, df, nil, 0, fmt.Errorf("unseal: %w", err))
	}
	analysis := analyze.Ask(plain, req.Question)
	n := e.recordAnalysis(req.JobID, config.OPCommandAsk)
	resp := types.AnalysisResponse{
		JobID:              req.JobID,
		Operation:          config.OPCommandAsk,
		Result:             analysis.Text,
		DocumentCommitment: req.DocumentCommitment,
		BlobRef:            req.BlobRef,
		Confidential:       true,
		ExtensionVersion:   config.Version,
		Mode:               analysis.Mode,
		Provider:           analysis.Provider,
		Model:              analysis.Model,
		AnalysisNumber:     n,
	}
	data, _ := json.Marshal(resp)
	return buildResult(action, df, data, 1, nil)
}

func (e *Extension) processActions(action teetypes.Action, df *instruction.DataFixed) teetypes.ActionResult {
	var req types.ActionsRequest
	if err := decodeJSON(df.OriginalMessage, &req); err != nil {
		return buildResult(action, df, nil, 0, fmt.Errorf("decoding request: %w", err))
	}
	if err := requireJobAndCommitment(req.JobID, req.DocumentCommitment); err != nil {
		return buildResult(action, df, nil, 0, err)
	}
	if strings.TrimSpace(req.BlobRef) == "" {
		return buildResult(action, df, nil, 0, fmt.Errorf("blobRef must not be empty"))
	}
	if strings.TrimSpace(req.SealedPayloadB64) == "" {
		return buildResult(action, df, nil, 0, fmt.Errorf("sealedPayloadB64 must not be empty"))
	}
	plain, err := seal.Unseal(req.SealedPayloadB64)
	if err != nil {
		return buildResult(action, df, nil, 0, fmt.Errorf("unseal: %w", err))
	}
	analysis := analyze.Actions(plain)
	n := e.recordAnalysis(req.JobID, config.OPCommandActions)
	resp := types.AnalysisResponse{
		JobID:              req.JobID,
		Operation:          config.OPCommandActions,
		Result:             analysis.Text,
		ActionItems:        analysis.ActionItems,
		DocumentCommitment: req.DocumentCommitment,
		BlobRef:            req.BlobRef,
		Confidential:       true,
		ExtensionVersion:   config.Version,
		Mode:               analysis.Mode,
		Provider:           analysis.Provider,
		Model:              analysis.Model,
		AnalysisNumber:     n,
	}
	data, _ := json.Marshal(resp)
	return buildResult(action, df, data, 1, nil)
}

func (e *Extension) processCompare(action teetypes.Action, df *instruction.DataFixed) teetypes.ActionResult {
	var req types.CompareRequest
	if err := decodeJSON(df.OriginalMessage, &req); err != nil {
		return buildResult(action, df, nil, 0, fmt.Errorf("decoding request: %w", err))
	}
	if strings.TrimSpace(req.JobID) == "" {
		return buildResult(action, df, nil, 0, fmt.Errorf("jobId must not be empty"))
	}
	if strings.TrimSpace(req.DocumentCommitmentA) == "" || strings.TrimSpace(req.DocumentCommitmentB) == "" {
		return buildResult(action, df, nil, 0, fmt.Errorf("documentCommitmentA and documentCommitmentB are required"))
	}
	if strings.TrimSpace(req.BlobRefA) == "" || strings.TrimSpace(req.BlobRefB) == "" {
		return buildResult(action, df, nil, 0, fmt.Errorf("blobRefA and blobRefB must not be empty"))
	}
	if strings.TrimSpace(req.SealedPayloadB64) == "" || strings.TrimSpace(req.SealedPayloadB64B) == "" {
		return buildResult(action, df, nil, 0, fmt.Errorf("sealedPayloadB64 and sealedPayloadB64B must not be empty"))
	}
	plainA, err := seal.Unseal(req.SealedPayloadB64)
	if err != nil {
		return buildResult(action, df, nil, 0, fmt.Errorf("unseal A: %w", err))
	}
	plainB, err := seal.Unseal(req.SealedPayloadB64B)
	if err != nil {
		return buildResult(action, df, nil, 0, fmt.Errorf("unseal B: %w", err))
	}
	analysis := analyze.Compare(plainA, plainB)
	n := e.recordAnalysis(req.JobID, config.OPCommandCompare)
	resp := types.AnalysisResponse{
		JobID:            req.JobID,
		Operation:        config.OPCommandCompare,
		Result:           analysis.Text,
		BlobRef:          req.BlobRefA,
		BlobRefB:         req.BlobRefB,
		Confidential:     true,
		ExtensionVersion: config.Version,
		Mode:             analysis.Mode,
		Provider:         analysis.Provider,
		Model:            analysis.Model,
		AnalysisNumber:   n,
	}
	data, _ := json.Marshal(resp)
	return buildResult(action, df, data, 1, nil)
}

func (e *Extension) recordAnalysis(jobID, operation string) int {
	e.mu.Lock()
	defer e.mu.Unlock()
	e.analysisCount++
	e.lastOperation = operation
	e.lastJobID = jobID
	return e.analysisCount
}

func decodeJSON(raw []byte, dest any) error {
	dec := json.NewDecoder(bytes.NewReader(raw))
	dec.DisallowUnknownFields()
	return dec.Decode(dest)
}

func requireJobAndCommitment(jobID, commitment string) error {
	if strings.TrimSpace(jobID) == "" {
		return fmt.Errorf("jobId must not be empty")
	}
	if strings.TrimSpace(commitment) == "" {
		return fmt.Errorf("documentCommitment must not be empty")
	}
	return nil
}
