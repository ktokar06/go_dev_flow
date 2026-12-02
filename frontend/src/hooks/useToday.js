import { useEffect, useState } from "react";

export function useToday() {
	const [today, setToday] = useState(null);
	useEffect(() => {
		setToday(new Date());
	}, []);
	return today;
}
