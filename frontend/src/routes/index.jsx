import { Link, defineRoute as createFileRoute } from "lib/navigation";
import ProductDemo from "components/common/ProductDemo";

export const Route = createFileRoute("/")({
	head: () => ({ meta: [{ title: "GoDevFlow - полный цикл разработки" }] }),
	component: LandingPage,
});

const ROLES = [
	[
		"TL",
		"Team Lead",
		"Доска команды, ревью архитектуры, планирование спринта.",
	],
	["BE", "Backend", "Задачи сервисов, документация API и дефекты."],
	["FE", "Frontend", "Задачи интерфейса, ревью и связанные проверки."],
	[
		"FS",
		"Full-stack",
		"Frontend и Backend: интерфейсы, API и задачи обоих направлений.",
	],
	["QA", "QA", "Тест-кейсы, чек-листы, ожидаемый и фактический результат."],
	["DO", "DevOps", "Карточки релизов, настройки подключений и события."],
	["DB", "DBA", "Документация данных и задачи изменения схемы."],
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
	[
		"Релизы",
		"Состав изменений, согласования и история карточки релиза. Автоматическая поставка пока отключена.",
	],
];

const STEPS = [
	["Замысел", "Фиксируем цель, требования и контекст проекта."],
	["Задача", "Связываем задачу с исполнителем, спринтом и результатом."],
	["Ревью", "Проверяем изменения и связанные решения."],
	["Тест", "Подтверждаем тестами, дефектами и окружением."],
	["Релиз", "Собираем изменения и фиксируем решение о выпуске."],
];

function LandingPage() {
	const scrollToSection = (event) => {
		if (
			event.button !== 0 ||
			event.metaKey ||
			event.ctrlKey ||
			event.shiftKey ||
			event.altKey
		)
			return;
		const target = document.getElementById(
			event.currentTarget.hash.slice(1),
		);
		if (!target) return;
		event.preventDefault();
		if (window.location.hash)
			window.history.replaceState(window.history.state, "", "/");
		target.scrollIntoView();
	};
	return (
		<div className="gdf-land">
			<a className="gdf-skip" href="#main">
				К содержимому
			</a>
			<header className="gdf-land-top">
				<Link
					to="/"
					className="gdf-land-logo"
					aria-label="GoDevFlow - на главную"
				>
					GoDevFlow
				</Link>
				<nav aria-label="Главная навигация" className="gdf-land-links">
					<a href="#features" onClick={scrollToSection}>
						Возможности
					</a>
					<a href="#roles" onClick={scrollToSection}>
						Для команд
					</a>
					<a href="#workflow" onClick={scrollToSection}>
						Как работает
					</a>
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

				<figure className="gdf-land-shot gdf-land-demo">
					<ProductDemo />
				</figure>

				<section
					id="features"
					className="gdf-land-block"
					aria-labelledby="features-title"
				>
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

				<section
					id="roles"
					className="gdf-land-block"
					aria-labelledby="roles-title"
				>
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

				<section
					id="workflow"
					className="gdf-land-block"
					aria-labelledby="workflow-title"
				>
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
				<div>
					<span>GoDevFlow</span>
					<p>Полный цикл разработки</p>
				</div>
				<div
					className="gdf-land-authors"
					aria-label="Разработчики проекта"
				>
					<div>
						<strong>Смолин Вадим</strong>
						<span>Участник · Frontend</span>
						<a
							href="https://t.me/zlxssc"
							target="_blank"
							rel="noopener noreferrer"
						>
							@zlxssc
						</a>
					</div>
					<div>
						<strong>Токар Кирилл</strong>
						<span>Владелец проекта · Full-stack</span>
						<a
							href="https://t.me/zegwaer"
							target="_blank"
							rel="noopener noreferrer"
						>
							@zegwaer
						</a>
					</div>
				</div>
			</footer>
		</div>
	);
}