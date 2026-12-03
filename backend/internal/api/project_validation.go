package api

import (
	"net/http"
	"path"
	"strings"
)

func validateProjectFields(w http.ResponseWriter, entity string, data map[string]any) bool {
	if entity == "code-files" {
		if value, exists := data["path"]; exists {
			name, ok := value.(string)

			if !ok || name == "" || len(name) > 500 || path.IsAbs(name) || path.Clean(name) != name || name == "." || name == ".." || strings.HasPrefix(name, "../") || strings.ContainsAny(name, "\\\x00\r\n") {
				writeError(w, 422, "Укажите относительный путь файла без .. и пустых сегментов")
				return false
			}
		}

		if value, exists := data["content"]; exists {
			content, ok := value.(string)

			if !ok || len(content) > 256*1024 || strings.ContainsRune(content, 0) {
				writeError(w, 422, "Текст файла должен быть не больше 256 КБ")
				return false
			}

			data["lines"] = strings.Count(content, "\n") + 1
		}

		return true
	}

	if entity != "projects" {
		return true
	}

	if value, ok := data["methodology"]; ok && value != "scrum" && value != "kanban" && value != "waterfall" {
		writeError(w, 422, "Выберите Scrum, Kanban или Waterfall")
		return false
	}

	if value, ok := data["repo"]; ok {
		repo, err := normalizeRepositories(value)

		if err != nil {
			writeError(w, 422, err.Error())
			return false
		}

		data["repo"] = repo
	}

	return true
}