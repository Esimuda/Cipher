package analyze

import (
	"bytes"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"os"
	"strings"
	"time"
	"unicode"
)

type Result struct {
	Text        string
	ActionItems []string
	Mode        string
	Provider    string
	Model       string
}

func Summarize(text string, maxWords int) Result {
	if maxWords <= 0 {
		maxWords = 80
	}
	if out, ok := tryProvider("summarize", text, "", maxWords); ok {
		return out
	}
	words := strings.Fields(text)
	n := len(words)
	if n > maxWords {
		words = words[:maxWords]
	}
	return Result{
		Text:     fmt.Sprintf("Summary (%d of %d words): %s", len(words), n, strings.Join(words, " ")),
		Mode:     "tee",
		Provider: "cipher-local",
		Model:    "heuristic-v1",
	}
}

func Ask(text, question string) Result {
	if out, ok := tryProvider("ask", text, question, 0); ok {
		return out
	}
	lower := strings.ToLower(text)
	for _, token := range strings.Fields(strings.ToLower(question)) {
		token = strings.Trim(token, "?,.!'\"")
		if len(token) < 4 {
			continue
		}
		if idx := strings.Index(lower, token); idx >= 0 {
			end := idx + 220
			if end > len(text) {
				end = len(text)
			}
			return Result{
				Text:     fmt.Sprintf("Related excerpt for %q: %s", question, strings.TrimSpace(text[idx:end])),
				Mode:     "tee",
				Provider: "cipher-local",
				Model:    "heuristic-v1",
			}
		}
	}
	return Result{
		Text:     fmt.Sprintf("No direct match for %q. Document length: %d characters.", question, len(text)),
		Mode:     "tee",
		Provider: "cipher-local",
		Model:    "heuristic-v1",
	}
}

func Actions(text string) Result {
	if out, ok := tryProvider("actions", text, "", 0); ok {
		return out
	}
	items := make([]string, 0, 5)
	for _, line := range strings.Split(text, "\n") {
		trimmed := strings.TrimSpace(line)
		lower := strings.ToLower(trimmed)
		if strings.HasPrefix(lower, "- [ ]") || strings.HasPrefix(lower, "* [ ]") ||
			strings.Contains(lower, "shall ") || strings.Contains(lower, "must ") ||
			strings.HasPrefix(lower, "action:") {
			items = append(items, trimmed)
		}
		if len(items) >= 5 {
			break
		}
	}
	if len(items) == 0 {
		items = append(items,
			"Review document obligations and deadlines.",
			"Confirm parties and governing terms.",
		)
	}
	return Result{
		Text:        strings.Join(items, "\n"),
		ActionItems: items,
		Mode:        "tee",
		Provider:    "cipher-local",
		Model:       "heuristic-v1",
	}
}

func Compare(a, b string) Result {
	if out, ok := tryProvider("compare", a+"\n---\n"+b, "", 0); ok {
		return out
	}
	wa := len(strings.Fields(a))
	wb := len(strings.Fields(b))
	return Result{
		Text: fmt.Sprintf(
			"Compare: Document A ~%d words; Document B ~%d words. Review obligations, payments, and termination for material differences.",
			wa, wb,
		),
		Mode:     "tee",
		Provider: "cipher-local",
		Model:    "heuristic-v1",
	}
}

func tryProvider(op, text, question string, maxWords int) (Result, bool) {
	// Default: never send document text to an external LLM.
	// Set CIPHER_ALLOW_EXTERNAL_LLM=true only if you accept that tradeoff.
	if os.Getenv("CIPHER_ALLOW_EXTERNAL_LLM") != "1" && os.Getenv("CIPHER_ALLOW_EXTERNAL_LLM") != "true" {
		return Result{}, false
	}
	apiKey := strings.TrimSpace(os.Getenv("AI_API_KEY"))
	if apiKey == "" {
		return Result{}, false
	}
	model := os.Getenv("AI_MODEL")
	if model == "" {
		model = "gpt-4o-mini"
	}
	base := strings.TrimRight(os.Getenv("AI_BASE_URL"), "/")
	if base == "" {
		base = "https://api.openai.com/v1"
	}

	prompt := buildPrompt(op, text, question, maxWords)
	body, _ := json.Marshal(map[string]any{
		"model": model,
		"messages": []map[string]string{
			{"role": "system", "content": "You analyze confidential documents inside a TEE. Be concise and factual."},
			{"role": "user", "content": prompt},
		},
		"temperature": 0.2,
	})

	client := &http.Client{Timeout: 45 * time.Second}
	req, err := http.NewRequest(http.MethodPost, base+"/chat/completions", bytes.NewReader(body))
	if err != nil {
		return Result{}, false
	}
	req.Header.Set("Authorization", "Bearer "+apiKey)
	req.Header.Set("Content-Type", "application/json")
	resp, err := client.Do(req)
	if err != nil {
		return Result{}, false
	}
	defer resp.Body.Close()
	raw, _ := io.ReadAll(resp.Body)
	if resp.StatusCode < 200 || resp.StatusCode >= 300 {
		return Result{}, false
	}
	var parsed struct {
		Choices []struct {
			Message struct {
				Content string `json:"content"`
			} `json:"message"`
		} `json:"choices"`
	}
	if err := json.Unmarshal(raw, &parsed); err != nil || len(parsed.Choices) == 0 {
		return Result{}, false
	}
	content := strings.TrimSpace(parsed.Choices[0].Message.Content)
	out := Result{
		Text:     content,
		Mode:     "tee-provider",
		Provider: "openai-compatible",
		Model:    model,
	}
	if op == "actions" {
		out.ActionItems = splitActionLines(content)
	}
	return out, true
}

func buildPrompt(op, text, question string, maxWords int) string {
	switch op {
	case "summarize":
		if maxWords <= 0 {
			maxWords = 80
		}
		return fmt.Sprintf("Summarize this document in about %d words:\n\n%s", maxWords, text)
	case "ask":
		return fmt.Sprintf("Answer the question using only the document.\nQuestion: %s\n\nDocument:\n%s", question, text)
	case "actions":
		return "Extract concrete action items from this document as a bullet list:\n\n" + text
	case "compare":
		return "Compare these two documents. Highlight material differences:\n\n" + text
	default:
		return text
	}
}

func splitActionLines(content string) []string {
	items := make([]string, 0, 8)
	for _, line := range strings.Split(content, "\n") {
		trimmed := strings.TrimSpace(line)
		trimmed = strings.TrimLeftFunc(trimmed, func(r rune) bool {
			return r == '-' || r == '*' || r == '•' || unicode.IsSpace(r) || unicode.IsDigit(r) || r == '.'
		})
		if trimmed != "" {
			items = append(items, trimmed)
		}
		if len(items) >= 8 {
			break
		}
	}
	return items
}
