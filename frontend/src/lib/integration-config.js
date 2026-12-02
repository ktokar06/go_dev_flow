import { apiFetch, API_BASE } from "api/client";

const BACKEND_API_PREFIX = "/api";

export async function getIntegrationConfig() {
	const result = await apiFetch(`${BACKEND_API_PREFIX}/config/integrations`);
	return result?.items || [];
}

export async function updateIntegrationConfig(key, data) {
	return apiFetch(`${BACKEND_API_PREFIX}/config/integrations/${key}`, {
		method: "PUT",
		body: data,
	});
}

export async function runIntegrationAction(key, action, body = {}) {
	return apiFetch(`${BACKEND_API_PREFIX}/integrations/${key}/${action}`, {
		method: "POST",
		body,
	});
}

export const webhookUrl = (key) =>
	`${API_BASE || window.location.origin}${BACKEND_API_PREFIX}/webhooks/${key}`;

export const INTEGRATIONS = {
	jenkins: {
		name: "Jenkins",
		role: "CI/CD",
		description: "Запуск job, статус последней сборки, события сборок и деплоев.",
		urlHint: "Адрес Jenkins, например https://ci.company.dev/jenkins",
		userLabel: "Пользователь Jenkins",
		tokenLabel: "API token",
		actions: [
			{
				id: "build",
				label: "Запустить job",
				fields: [
					{ id: "job", label: "Job", placeholder: "mobile-web" },
					{ id: "branch", label: "BRANCH (необязательно)", placeholder: "main" },
				],
			},
			{
				id: "last-build",
				label: "Статус последней сборки",
				fields: [{ id: "job", label: "Job", placeholder: "mobile-web" }],
			},
		],
	},
	kafka: {
		name: "Kafka",
		role: "Шина событий",
		description: "Публикация событий в топики через Kafka REST Proxy.",
		urlHint: "Адрес Kafka REST Proxy, например http://kafka-rest:8082",
		userLabel: "Пользователь (если включена авторизация)",
		tokenLabel: "Пароль / API key",
		actions: [
			{
				id: "publish",
				label: "Опубликовать событие",
				fields: [
					{ id: "topic", label: "Топик", placeholder: "release.events" },
					{ id: "key", label: "Ключ", placeholder: "release-2.4" },
					{
						id: "value",
						label: "Значение (JSON)",
						placeholder: '{"status":"ready"}',
						multiline: true,
					},
				],
			},
		],
	},
	n8n: {
		name: "n8n",
		role: "Автоматизация",
		description: "Запуск workflow по webhook и приём результатов обратно в GoDevFlow.",
		urlHint: "Адрес n8n, например https://n8n.company.dev",
		userLabel: "Пользователь (basic auth, если включён)",
		tokenLabel: "API key n8n",
		actions: [
			{
				id: "trigger",
				label: "Запустить workflow",
				fields: [
					{ id: "webhook", label: "Путь webhook", placeholder: "test-failure" },
					{
						id: "payload",
						label: "Данные (JSON)",
						placeholder: '{"case":"TC-API-202"}',
						multiline: true,
					},
				],
			},
		],
	},
};
