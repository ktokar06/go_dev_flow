import { entities } from "api/client";

export const createRecord = (entityName, data) =>
	entities[entityName].create(data);

export const updateRecord = (entityName, id, data) =>
	entities[entityName].update(id, data);

export const deleteRecord = (entityName, id) => entities[entityName].delete(id);