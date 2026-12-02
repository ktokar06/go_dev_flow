package integrations

type HistoryCursor struct {
	Initialized bool          `json:"initialized"`
	Complete    bool          `json:"complete"`
	Version     string        `json:"version"`
	Imported    int           `json:"imported"`
	NextCursor  string        `json:"next_cursor,omitempty"`
	Pending     []HistoryTask `json:"pending,omitempty"`
}