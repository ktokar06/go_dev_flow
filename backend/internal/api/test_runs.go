package api

import (
	"math"
	"net/http"
)

func (a *API) validateTestRun(w http.ResponseWriter, r *http.Request, id string, data map[string]any) bool {
	merged := map[string]any{}

	if id != "" {
		var err error
		merged, err = a.postgres.Get(r.Context(), "test-runs", id)

		if err != nil {
			writeStoreError(w, err)
			return false
		}
	}

	for key, value := range data {
		merged[key] = value
	}

	counts := map[string]float64{}
	fields := map[string]string{}

	for _, key := range []string{"total", "passed", "failed", "skipped"} {
		value := merged[key]

		if value == nil {
			value = float64(0)
		}

		n, ok := value.(float64)

		if !ok || n < 0 || n > math.MaxInt32 || n != math.Trunc(n) {
			fields[key] = "Укажите неотрицательное целое число"
		} else {
			counts[key] = n
		}
	}

	if len(fields) == 0 {
		sum := counts["passed"] + counts["failed"] + counts["skipped"]

		if sum > counts["total"] {
			fields["total"] = "Сумма результатов превышает число кейсов"
		}

		if merged["status"] == "passed" && (counts["total"] == 0 || counts["failed"] > 0 || sum != counts["total"]) {
			fields["status"] = "Успешный прогон требует завершённых кейсов без падений"
		}
	}

	switch merged["status"] {
	case "running", "passed", "failed", "aborted":
	default:
		fields["status"] = "Выберите статус прогона"
	}

	if len(fields) > 0 {
		writeValidationError(w, fields)
		return false
	}

	return true
}