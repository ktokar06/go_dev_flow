import { useEffect, useRef } from "react";

export default function ProductDemo() {
	const video = useRef(null);
	useEffect(() => {
		const media = window.matchMedia("(prefers-reduced-motion: reduce)");
		const sync = () => {
			if (media.matches) video.current?.pause();
			else video.current?.play().catch(() => undefined);
		};
		sync();
		media.addEventListener("change", sync);
		return () => media.removeEventListener("change", sync);
	}, []);
	return (
		<video
			ref={video}
			className="gdf-product-demo"
			aria-label="Демонстрация GoDevFlow: доска, задача, тестирование, релизы, интеграции и VM"
			poster="/media/godevflow-demo.webp"
			width="1600"
			height="900"
			muted
			loop
			playsInline
			preload="metadata"
		>
			<source src="/media/godevflow-demo.mp4" type="video/mp4" />
			Ваш браузер не поддерживает видео. Доска, карточка задачи,
			тестирование, релизы, интеграции и VM доступны в GoDevFlow.
		</video>
	);
}