export default function FeaturePlaceholder({ title, description, children }) {
	return <section className="rounded-lg border border-dashed p-4" aria-label={title}>
		{title && <h3 className="text-sm font-semibold">{title}</h3>}
		<p className="mt-1 text-sm font-medium">Данный функционал в разработке</p>
		{description && <p className="mt-1 text-sm text-muted-foreground">{description}</p>}
		{children && <div className="mt-3">{children}</div>}
	</section>;
}
