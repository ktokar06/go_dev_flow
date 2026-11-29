package api

import "github.com/golang-jwt/jwt/v5"

func claimString(claims jwt.MapClaims, key string) string {
	value, ok := claims[key].(string)

	if !ok {
		return ""
	}

	return value
}