// Package types contains types that could be useful to other apps when interacting with this extension.
package types

import (
	"github.com/ethereum/go-ethereum/common"
)

// --- Requests (JSON OriginalMessage) ---
// ADR 0010/0011: no document plaintext; sealedPayloadB64 is TEE-only ciphertext.

type PingRequest struct {
	Nonce string `json:"nonce"`
}

type SummarizeRequest struct {
	JobID              string `json:"jobId"`
	DocumentCommitment string `json:"documentCommitment"`
	BlobRef            string `json:"blobRef"`
	SealedPayloadB64   string `json:"sealedPayloadB64"`
	MaxWords           int    `json:"maxWords"`
}

type AskRequest struct {
	JobID              string `json:"jobId"`
	DocumentCommitment string `json:"documentCommitment"`
	BlobRef            string `json:"blobRef"`
	SealedPayloadB64   string `json:"sealedPayloadB64"`
	Question           string `json:"question"`
}

type ActionsRequest struct {
	JobID              string `json:"jobId"`
	DocumentCommitment string `json:"documentCommitment"`
	BlobRef            string `json:"blobRef"`
	SealedPayloadB64   string `json:"sealedPayloadB64"`
}

type CompareRequest struct {
	JobID               string `json:"jobId"`
	DocumentCommitmentA string `json:"documentCommitmentA"`
	DocumentCommitmentB string `json:"documentCommitmentB"`
	BlobRefA            string `json:"blobRefA"`
	BlobRefB            string `json:"blobRefB"`
	SealedPayloadB64    string `json:"sealedPayloadB64"`
	SealedPayloadB64B   string `json:"sealedPayloadB64B"`
}

// --- Responses ---

type AnalysisResponse struct {
	JobID              string   `json:"jobId"`
	Operation          string   `json:"operation"`
	Result             string   `json:"result"`
	ActionItems        []string `json:"actionItems,omitempty"`
	DocumentCommitment string   `json:"documentCommitment,omitempty"`
	BlobRef            string   `json:"blobRef,omitempty"`
	BlobRefB           string   `json:"blobRefB,omitempty"`
	Confidential       bool     `json:"confidential"`
	ExtensionVersion   string   `json:"extensionVersion"`
	// Mode is "tee" (heuristic) or "tee-provider" when AI_API_KEY is set inside the enclave.
	Mode           string `json:"mode"`
	Provider       string `json:"provider,omitempty"`
	Model          string `json:"model,omitempty"`
	AnalysisNumber int    `json:"analysisNumber"`
}

type PingResponse struct {
	Nonce            string `json:"nonce"`
	Ok               bool   `json:"ok"`
	Confidential     bool   `json:"confidential"`
	ExtensionVersion string `json:"extensionVersion"`
	Message          string `json:"message"`
}

// State holds the extension's observable state, returned by GET /state.
type State struct {
	AnalysisCount int    `json:"analysisCount"`
	LastOperation string `json:"lastOperation"`
	LastJobID     string `json:"lastJobId"`
	PingCount     int    `json:"pingCount"`
}

// --- DO NOT MODIFY below this line. ---

// StateResponse is the envelope returned by GET /state.
type StateResponse struct {
	StateVersion common.Hash `json:"stateVersion"`
	State        State       `json:"state"`
}
