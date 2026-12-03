package api

import (
	"errors"
	"net/http"
	"net/url"
	"strings"
)

func normalizeRepository(raw string) (string, error) {
	u, err := url.Parse(strings.TrimSpace(raw))

	if err != nil || u.Hostname() == "" || (u.Scheme != "https" && u.Scheme != "http") || u.User != nil || u.RawQuery != "" || u.Fragment != "" || u.ForceQuery {
		return "", errors.New("Укажите HTTP(S)-ссылку на репозиторий без credentials и параметров")
	}

	u.Host = strings.ToLower(u.Host)
	u.Path = strings.TrimSuffix(strings.TrimRight(u.Path, "/"), ".git")
	parts := strings.Split(strings.Trim(u.Path, "/"), "/")

	if len(parts) < 2 || (u.Hostname() == "github.com" && len(parts) != 2) {
		return "", errors.New("Укажите ссылку на репозиторий, а не файл или ветку")
	}

	for _, part := range parts {
		if part == "" || part == "." || part == ".." {
			return "", errors.New("Некорректный путь репозитория")
		}
	}

	if u.Hostname() == "github.com" {
		u.Path = strings.ToLower(u.Path)
	}

	return u.String(), nil
}

func normalizeRepositories(value any) (string, error) {
	if value == nil {
		return "", nil
	}

	raw, ok := value.(string)

	if !ok || len(raw) > 32768 {
		return "", errors.New("Некорректный список репозиториев")
	}

	seen := map[string]bool{}
	items := []string{}

	for _, line := range strings.Split(raw, "\n") {
		if strings.TrimSpace(line) == "" {
			continue
		}

		item, err := normalizeRepository(line)

		if err != nil {
			return "", err
		}

		if seen[item] {
			return "", errors.New("Данный проект уже добавлен")
		}

		seen[item] = true
		items = append(items, item)
	}

	if len(items) > 50 {
		return "", errors.New("Не более 50 репозиториев проекта")
	}

	return strings.Join(items, "\n"), nil
}

func (a *API) addRepository(w http.ResponseWriter, r *http.Request) {
	claims, err := a.claims(r)

	if err != nil {
		writeError(w, 401, "unauthorized")
		return
	}

	if r.Method != http.MethodPost {
		writeError(w, 405, "use POST")
		return
	}

	if !a.policy.CanWrite(claimString(claims, "role"), "projects") {
		writeError(w, 403, "forbidden")
		return
	}

	var input struct {
		URL string `json:"url"`
	}

	if decodeJSON(w, r, &input) != nil {
		writeError(w, 422, "invalid repository")
		return
	}

	address, err := normalizeRepository(input.URL)

	if err != nil {
		writeError(w, 422, err.Error())
		return
	}

	id := strings.TrimSuffix(strings.TrimPrefix(r.URL.Path, "/projects/"), "/repositories")
	tx, err := a.postgres.Pool.BeginTxx(r.Context(), nil)

	if err != nil {
		writeInternalError(w, err)
		return
	}

	defer tx.Rollback()
	var current string

	if err := tx.GetContext(r.Context(), &current, `select coalesce(repo,'') from projects where id=$1 for update`, id); err != nil {
		writeStoreError(w, err)
		return
	}

	joined, err := normalizeRepositories(current + "\n" + address)

	if err != nil {
		writeError(w, 409, err.Error())
		return
	}

	if _, err := tx.ExecContext(r.Context(), `update projects set repo=$2 where id=$1`, id, joined); err != nil {
		writeStoreError(w, err)
		return
	}

	if err := tx.Commit(); err != nil {
		writeInternalError(w, err)
		return
	}

	writeJSON(w, 201, map[string]string{"repo": joined})
}