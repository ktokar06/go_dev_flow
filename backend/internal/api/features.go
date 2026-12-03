package api

import (
	"godevflow/backend/internal/service"
	"net/http"
)

const releaseDeliveryUnavailable = "Автоматическая поставка пока недоступна: требуется проверка изоляции и разрешённых jobs"

func (a *API) featureAvailability(w http.ResponseWriter, r *http.Request) {
	if _, err := a.claims(r); err != nil {
		writeError(w, http.StatusUnauthorized, "unauthorized")
		return
	}

	if r.Method != http.MethodGet {
		writeError(w, http.StatusMethodNotAllowed, "use GET")
		return
	}

	reason := ""

	if !service.InfrastructureAvailable() {
		reason = service.ErrInfrastructureUnavailable.Error()
	}

	writeJSON(w, http.StatusOK, map[string]any{
		"virtual_machines": map[string]any{"available": service.InfrastructureAvailable(), "reason": reason},
		"release_delivery": map[string]any{"available": false, "reason": releaseDeliveryUnavailable},
	})
}

func unavailableWrite(entity, method string, data map[string]any) string {
	if method == http.MethodGet {
		return ""
	}

	switch entity {
	case "task-history", "defect-history", "release-history":
		return "История изменений записывается только сервером"
	case "team-checkins":
		if method != http.MethodPost {
			return "Чек-ины сохраняются как новые записи истории"
		}
	}

	return ""
}