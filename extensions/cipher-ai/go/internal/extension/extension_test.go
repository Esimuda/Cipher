package extension

import (
	"crypto/aes"
	"crypto/cipher"
	"crypto/rand"
	"encoding/base64"
	"encoding/hex"
	"encoding/json"
	"net/http"
	"os"
	"strings"
	"testing"

	"extension-scaffold/internal/config"
	"extension-scaffold/pkg/types"

	"github.com/ethereum/go-ethereum/common"
	"github.com/ethereum/go-ethereum/common/hexutil"
	teetypes "github.com/flare-foundation/tee-node/pkg/types"
	teeutils "github.com/flare-foundation/tee-node/pkg/utils"
)

func toHash(s string) common.Hash { return teeutils.ToHash(s) }

func buildTestAction(opType, opCommand common.Hash, originalMessage []byte) teetypes.Action {
	type dataFixed struct {
		InstructionID      common.Hash    `json:"instructionId"`
		TeeID              common.Address `json:"teeId"`
		Timestamp          uint64         `json:"timestamp"`
		RewardEpochID      uint32         `json:"rewardEpochId"`
		OPType             common.Hash    `json:"opType"`
		OPCommand          common.Hash    `json:"opCommand"`
		Cosigners          []string       `json:"cosigners"`
		CosignersThreshold uint64         `json:"cosignersThreshold"`
		OriginalMessage    hexutil.Bytes  `json:"originalMessage"`
	}

	df := dataFixed{
		OPType:          opType,
		OPCommand:       opCommand,
		OriginalMessage: originalMessage,
	}
	msg, _ := json.Marshal(df)

	return teetypes.Action{
		Data: teetypes.ActionData{
			ID:            common.HexToHash("0x1234"),
			SubmissionTag: "submit",
			Message:       msg,
		},
	}
}

func sealInline(t *testing.T, text string) string {
	t.Helper()
	dek := make([]byte, 32)
	iv := make([]byte, 12)
	_, _ = rand.Read(dek)
	_, _ = rand.Read(iv)
	block, err := aes.NewCipher(dek)
	if err != nil {
		t.Fatal(err)
	}
	gcm, err := cipher.NewGCM(block)
	if err != nil {
		t.Fatal(err)
	}
	ct := gcm.Seal(nil, iv, []byte(text), nil)
	payload, _ := json.Marshal(map[string]any{
		"v":             1,
		"alg":           "aes-256-gcm+inline-dek",
		"ivHex":         hex.EncodeToString(iv),
		"ciphertextHex": hex.EncodeToString(ct),
		"wrappedDekB64": base64.StdEncoding.EncodeToString(dek),
	})
	return base64.StdEncoding.EncodeToString(payload)
}

func TestProcessAction_ValidPing(t *testing.T) {
	e := &Extension{}
	payload, _ := json.Marshal(types.PingRequest{Nonce: "n-1"})
	action := buildTestAction(toHash(config.OPTypeDoc), toHash(config.OPCommandPing), payload)

	status, body := e.processAction(action)
	if status != http.StatusOK {
		t.Fatalf("expected %d, got %d: %s", http.StatusOK, status, body)
	}
	var result teetypes.ActionResult
	_ = json.Unmarshal(body, &result)
	if result.Status != 1 {
		t.Fatalf("expected success, got %d (%s)", result.Status, result.Log)
	}
}

func TestProcessAction_ValidSummarizeUnseal(t *testing.T) {
	os.Setenv("CIPHER_TEE_DEV_UNSEAL", "true")
	defer os.Unsetenv("CIPHER_TEE_DEV_UNSEAL")

	e := &Extension{}
	payload, _ := json.Marshal(types.SummarizeRequest{
		JobID:              "job-1",
		DocumentCommitment: "0xabc",
		BlobRef:            "vaults/v1/d1.bin",
		SealedPayloadB64:   sealInline(t, "Alpha beta gamma delta epsilon"),
		MaxWords:           3,
	})
	action := buildTestAction(toHash(config.OPTypeDoc), toHash(config.OPCommandSummarize), payload)

	status, body := e.processAction(action)
	if status != http.StatusOK {
		t.Fatalf("expected %d, got %d: %s", http.StatusOK, status, body)
	}
	var result teetypes.ActionResult
	_ = json.Unmarshal(body, &result)
	if result.Status != 1 {
		t.Fatalf("expected success, got %d (%s)", result.Status, result.Log)
	}
	var resp types.AnalysisResponse
	_ = json.Unmarshal(result.Data, &resp)
	if resp.Mode != "tee" || !resp.Confidential {
		t.Fatalf("unexpected response: %+v", resp)
	}
	if !strings.Contains(resp.Result, "Alpha") {
		t.Fatalf("summary missing words: %q", resp.Result)
	}
}

func TestProcessSummarize_RejectsPlaintextField(t *testing.T) {
	e := &Extension{}
	payload := []byte(`{"jobId":"job-1","documentCommitment":"0xabc","text":"secret"}`)
	action := buildTestAction(toHash(config.OPTypeDoc), toHash(config.OPCommandSummarize), payload)
	_, body := e.processAction(action)
	var result teetypes.ActionResult
	_ = json.Unmarshal(body, &result)
	if result.Status != 0 {
		t.Fatalf("expected error status for plaintext field, got %d", result.Status)
	}
}

func TestProcessAsk_Unseal(t *testing.T) {
	os.Setenv("CIPHER_TEE_DEV_UNSEAL", "true")
	defer os.Unsetenv("CIPHER_TEE_DEV_UNSEAL")
	e := &Extension{}
	payload, _ := json.Marshal(types.AskRequest{
		JobID:              "job-2",
		DocumentCommitment: "0xdef",
		BlobRef:            "vaults/v1/d2.bin",
		SealedPayloadB64:   sealInline(t, "The agreement allows termination after thirty days notice."),
		Question:           "What about termination?",
	})
	action := buildTestAction(toHash(config.OPTypeDoc), toHash(config.OPCommandAsk), payload)
	_, body := e.processAction(action)
	var result teetypes.ActionResult
	_ = json.Unmarshal(body, &result)
	if result.Status != 1 {
		t.Fatalf("expected success, got %d (%s)", result.Status, result.Log)
	}
}

func TestProcessCompare(t *testing.T) {
	os.Setenv("CIPHER_TEE_DEV_UNSEAL", "true")
	defer os.Unsetenv("CIPHER_TEE_DEV_UNSEAL")
	e := &Extension{}
	payload, _ := json.Marshal(types.CompareRequest{
		JobID:               "job-4",
		DocumentCommitmentA: "0xaa",
		DocumentCommitmentB: "0xbb",
		BlobRefA:            "vaults/v1/a.bin",
		BlobRefB:            "vaults/v1/b.bin",
		SealedPayloadB64:    sealInline(t, "one two three"),
		SealedPayloadB64B:   sealInline(t, "one two three four five"),
	})
	action := buildTestAction(toHash(config.OPTypeDoc), toHash(config.OPCommandCompare), payload)
	_, body := e.processAction(action)
	var result teetypes.ActionResult
	_ = json.Unmarshal(body, &result)
	if result.Status != 1 {
		t.Fatalf("expected success, got %d (%s)", result.Status, result.Log)
	}
}
