package integrations

type HistoryTask struct {
	Path   string `json:"path"`
	Name   string `json:"name"`
	Builds bool   `json:"builds"`
	Offset int    `json:"offset"`
	Depth  int    `json:"depth"`
}