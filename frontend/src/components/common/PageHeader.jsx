export default function PageHeader({ title, description, children }) {
	return (
		<header className="ds-page-header">
			<div className="flex flex-wrap items-start justify-between gap-3">
				<div className="min-w-0">
					<h1>{title}</h1>
					{description && (
						<p className="app-page-description">{description}</p>
					)}
				</div>
				{children && (
					<div className="flex flex-wrap items-center gap-2">
						{children}
					</div>
				)}
			</div>
		</header>
	);
}