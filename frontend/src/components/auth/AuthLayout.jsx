import AuthIllustration from "components/auth/AuthIllustration";

export function AuthLayout({ title, heading, subtitle, footer, children }) {
	const pageTitle = heading || title;
	return (
		<div className="jira-auth-shell min-h-screen bg-white text-[#292a2e]">
			<aside className="jira-auth-aside" aria-hidden="true">
				<AuthIllustration />
			</aside>
			<main id="main" className="jira-auth-main">
				<div className="jira-auth-form-wrap">
					{pageTitle && <h1>{pageTitle}</h1>}
					{subtitle && (
						<p className="jira-auth-subtitle">{subtitle}</p>
					)}
					<div className="jira-auth-form auth-flat">{children}</div>
					{footer && <p className="jira-auth-footer">{footer}</p>}
					<a href="/" className="jira-auth-home">
						На главную
					</a>
				</div>
			</main>
		</div>
	);
}