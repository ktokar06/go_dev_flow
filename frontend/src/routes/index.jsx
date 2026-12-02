import { Link, defineRoute as createFileRoute } from "lib/navigation";

export const Route = createFileRoute("/")({
	head: () => ({ meta: [{ title: "GoDevFlow — полный цикл разработки" }] }),
	component: LandingPage,
});

const ROLES = [
	["TL", "Team Lead", "Доска команды, ревью архитектуры, планирование спринта."],
	["BE", "Backend", "API, сервисы, интеграции Kafka и n8n, свои задачи и баги."],
	["FE", "Frontend", "Экраны, доступность, сборки в Jenkins, баги интерфейса."],
	["QA", "QA", "Тест-кейсы, чек-листы, баг-репорты, API-проверки, Quality Gate."],
	["DO", "DevOps", "CI/CD, окружения, мониторинг, выкат и откат релизов."],
	["DB", "DBA", "Схема данных, миграции, индексы, бэкапы и производительность БД."],
];

const FEATURES = [
	[
		"Проекты и задачи",
		"Задачи, спринты, документация и решения команды в одном рабочем пространстве.",
	],
	[
		"Качество",
		"Тест-кейсы с чек-листами, дефекты с ожидаемым и фактическим результатом, API-проверки.",
	],
	["Релизы", "Quality Gate, approvals, попытки выката и откат с полной историей действий."],
];

const STEPS = [
	["Замысел", "Фиксируем цель, требования и контекст проекта."],
	["Задача", "Связываем задачу с исполнителем, спринтом и результатом."],
	["Ревью", "Проверяем изменения и связанные решения."],
	["Тест", "Подтверждаем тестами, дефектами и окружением."],
	["Релиз", "Проходим Quality Gate и фиксируем результат поставки."],
];

function LandingPage() {
	return (
		<div className="gdf-land">
			<header className="gdf-land-top">
				<Link to="/" className="gdf-land-logo" aria-label="GoDevFlow — на главную">
					GoDevFlow
				</Link>
				<nav aria-label="Главная навигация" className="gdf-land-links">
					<a href="#features">Возможности</a>
					<a href="#roles">Для команд</a>
					<a href="#workflow">Как работает</a>
				</nav>
				<Link to="/login" className="gdf-land-btn">
					Войти
				</Link>
			</header>

			<main id="main">
				<section className="gdf-land-hero" aria-labelledby="hero-title">
					<p className="gdf-land-meta">
						<span>SDLC-платформа</span>
						<span>Задачи · Тесты · Релизы</span>
					</p>
					<h1 id="hero-title">
						От идеи
						<br />
						до релиза
					</h1>
				</section>

				<figure className="gdf-land-shot">
					<img
						src="/main.png"
						alt="Поток разработки GoDevFlow: задачи, код, проверки качества и релиз"
						width="1600"
						height="900"
						fetchPriority="high"
					/>
					<figcaption>
						<span>
							Планируйте проекты, ведите задачи, проверяйте качество и выпускайте
							изменения без потери контекста.
						</span>
					</figcaption>
				</figure>

				<section id="features" className="gdf-land-block" aria-labelledby="features-title">
					<div className="gdf-land-block-head">
						<h2 id="features-title">Возможности</h2>
					</div>
					<div className="gdf-land-features">
						{FEATURES.map(([title, copy]) => (
							<article key={title}>
								<h3>{title}</h3>
								<p>{copy}</p>
							</article>
						))}
					</div>
				</section>

				<section id="roles" className="gdf-land-block" aria-labelledby="roles-title">
					<div className="gdf-land-block-head">
						<h2 id="roles-title">Для команд</h2>
					</div>
					<ul className="gdf-land-roles">
						{ROLES.map(([abbr, role, copy]) => (
							<li key={role}>
								<span aria-hidden="true">{abbr}</span>
								<b>{role}</b>
								<p>{copy}</p>
							</li>
						))}
					</ul>
				</section>

				<section id="workflow" className="gdf-land-block" aria-labelledby="workflow-title">
					<div className="gdf-land-block-head">
						<h2 id="workflow-title">Как работает</h2>
					</div>
					<ol className="gdf-land-steps">
						{STEPS.map(([step, copy]) => (
							<li key={step}>
								<b>{step}</b>
								<p>{copy}</p>
							</li>
						))}
					</ol>
				</section>
			</main>

			<footer className="gdf-land-foot">
				<span>GoDevFlow</span>
				<span>Полный цикл разработки</span>
			</footer>
		</div>
	);
}
