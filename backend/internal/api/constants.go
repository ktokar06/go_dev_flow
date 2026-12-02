package api

import "time"

const tokenLifetime = 24 * time.Hour

const (
	statusBadRequest           = 400
	statusUnauthorized         = 401
	statusForbidden            = 403
	statusNotFound             = 404
	statusMethodNotAllowed     = 405
	statusConflict             = 409
	statusValidationError      = 422
	statusRateLimited          = 429
	statusBadGateway           = 502
	statusServiceUnavailable   = 503
	statusInternalServerError  = 500
	statusUnsupportedMediaType = 415
)

const (
	errorCodeBadRequest         = "BAD_REQUEST"
	errorCodeUnauthorized       = "UNAUTHORIZED"
	errorCodeForbidden          = "FORBIDDEN"
	errorCodeNotFound           = "NOT_FOUND"
	errorCodeConflict           = "CONFLICT"
	errorCodeValidationError    = "VALIDATION_ERROR"
	errorCodeRateLimited        = "RATE_LIMITED"
	errorCodeBadGateway         = "BAD_GATEWAY"
	errorCodeServiceUnavailable = "SERVICE_UNAVAILABLE"
	errorCodeInternal           = "INTERNAL_ERROR"
)