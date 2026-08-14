package main

import (
	"encoding/json"
	"flag"
	"os"
	"strings"
	"time"

	"extension-scaffold/tools/pkg/configs"
	"extension-scaffold/tools/pkg/fccutils"
	"extension-scaffold/tools/pkg/support"
	instrutils "extension-scaffold/tools/pkg/utils"

	"github.com/ethereum/go-ethereum/common"
	"github.com/flare-foundation/go-flare-common/pkg/logger"
	"github.com/pkg/errors"
)

type pingResponse struct {
	Nonce        string `json:"nonce"`
	Ok           bool   `json:"ok"`
	Confidential bool   `json:"confidential"`
}

type analysisResponse struct {
	JobID        string `json:"jobId"`
	Operation    string `json:"operation"`
	Result       string `json:"result"`
	Confidential bool   `json:"confidential"`
	Mode         string `json:"mode"`
}

func main() {
	af := flag.String("a", configs.AddressesFile, "file with deployed addresses")
	cf := flag.String("c", configs.ChainNodeURL, "chain node url")
	pf := flag.String("p", configs.ExtensionProxyURL, "extension proxy url")
	instructionSenderF := flag.String("instructionSender", "", "instructionSender address")
	flag.Parse()

	instructionSenderAddress := common.HexToAddress(*instructionSenderF)

	testSupport, err := support.DefaultSupport(*af, *cf)
	if err != nil {
		fccutils.FatalWithCause(err)
	}

	logger.Infof("Setting extension ID on instruction sender...")
	err = instrutils.SetExtensionId(testSupport, instructionSenderAddress)
	if err != nil {
		if strings.Contains(err.Error(), "already set") || strings.Contains(err.Error(), "Extension ID already set") {
			logger.Infof("Extension ID already set on contract, continuing")
		} else {
			logger.Errorf("setExtensionId failed: %s", err)
			fccutils.FatalWithCause(errors.Errorf(
				"setExtensionId failed — is the extension registered? Check that pre-build.sh completed successfully. Error: %s", err))
		}
	}

	logger.Infof("Sending DOC/PING instruction...")
	pingPayload, err := json.Marshal(map[string]interface{}{"nonce": "cipher-m1"})
	if err != nil {
		fccutils.FatalWithCause(err)
	}
	pingId, _, err := instrutils.SendPing(testSupport, instructionSenderAddress, pingPayload)
	if err != nil {
		fccutils.FatalWithCause(err)
	}
	logger.Infof("Instruction sent. ID: %s", pingId.Hex())
	time.Sleep(5 * time.Second)
	if err := verifyPingResult(*pf, pingId); err != nil {
		fccutils.FatalWithCause(err)
	}
	logger.Infof("Test passed: DOC/PING processed successfully")

	logger.Infof("Sending DOC/SUMMARIZE instruction...")
	// Dev inline seal for run-test; production uses RSA-OAEP sealedPayloadB64 from the client.
	sumPayload, err := json.Marshal(map[string]interface{}{
		"jobId":              "m1-demo-job",
		"documentCommitment": "0xdeadbeef",
		"blobRef":            "vaults/demo/sample.bin",
		"sealedPayloadB64":   os.Getenv("CIPHER_RUNTEST_SEALED_PAYLOAD_B64"),
		"maxWords":           12,
	})
	if err != nil {
		fccutils.FatalWithCause(err)
	}
	if sumPayload == nil || !strings.Contains(string(sumPayload), "sealedPayloadB64") {
		fccutils.FatalWithCause(errors.New("SUMMARIZE payload missing sealedPayloadB64 — set CIPHER_RUNTEST_SEALED_PAYLOAD_B64"))
	}
	if os.Getenv("CIPHER_RUNTEST_SEALED_PAYLOAD_B64") == "" {
		fccutils.FatalWithCause(errors.New("set CIPHER_RUNTEST_SEALED_PAYLOAD_B64 for DOC/SUMMARIZE e2e (inline or RSA seal)"))
	}
	sumId, _, err := instrutils.SendSummarize(testSupport, instructionSenderAddress, sumPayload)
	if err != nil {
		fccutils.FatalWithCause(err)
	}
	logger.Infof("Instruction sent. ID: %s", sumId.Hex())
	time.Sleep(5 * time.Second)
	if err := verifySummarizeResult(*pf, sumId); err != nil {
		fccutils.FatalWithCause(err)
	}
	logger.Infof("Test passed: DOC/SUMMARIZE processed successfully")

	logger.Infof("All Cipher FCC tests passed.")
}

func verifyPingResult(proxyURL string, instructionId common.Hash) error {
	actionResponse, err := fccutils.ActionResult(proxyURL, instructionId)
	if err != nil {
		return err
	}
	actionResult := actionResponse.Result
	if actionResult.Status == 0 {
		return errors.Errorf("instruction processing failed: %s", actionResult.Log)
	}
	if actionResult.Status == 2 {
		return errors.New("instruction still pending after polling, expected completed")
	}
	if len(actionResult.Data) == 0 {
		return errors.New("expected response data but got none")
	}

	var resp pingResponse
	if err := json.Unmarshal(actionResult.Data, &resp); err != nil {
		return errors.Errorf("failed to unmarshal response: %s", err)
	}
	if !resp.Ok || !resp.Confidential {
		return errors.Errorf("unexpected ping response: %+v", resp)
	}
	logger.Infof("Response data: %+v", resp)
	return nil
}

func verifySummarizeResult(proxyURL string, instructionId common.Hash) error {
	actionResponse, err := fccutils.ActionResult(proxyURL, instructionId)
	if err != nil {
		return err
	}
	actionResult := actionResponse.Result
	if actionResult.Status == 0 {
		return errors.Errorf("instruction processing failed: %s", actionResult.Log)
	}
	if actionResult.Status == 2 {
		return errors.New("instruction still pending after polling, expected completed")
	}
	if len(actionResult.Data) == 0 {
		return errors.New("expected response data but got none")
	}

	var resp analysisResponse
	if err := json.Unmarshal(actionResult.Data, &resp); err != nil {
		return errors.Errorf("failed to unmarshal response: %s", err)
	}
	if resp.Operation != "SUMMARIZE" || !resp.Confidential || resp.Result == "" {
		return errors.Errorf("unexpected summarize response: %+v", resp)
	}
	if resp.Mode != "tee" && resp.Mode != "tee-provider" {
		return errors.Errorf("expected tee mode, got %q", resp.Mode)
	}
	logger.Infof("Response data: %+v", resp)
	return nil
}
