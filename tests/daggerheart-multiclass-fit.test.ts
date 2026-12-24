import assert from "node:assert";
import { multiclassCardsFit as fit } from "../src/utilities/daggerheartLevelUp";
import { test } from "vitest";

test("multiclass card limits", () => {
	const c = (...lv: number[]) => lv.map((level, i) => ({ name: "c" + i, level } as any));
	assert(fit([], undefined, 5));
	assert(!fit(c(1), undefined, 5), "no multiclass");
	assert(fit(c(3), 5, 5)); assert(!fit(c(4), 5, 5)); assert(!fit(c(1, 1), 5, 5), "one card at level 5");
	assert(fit(c(3, 3), 5, 6)); assert(!fit(c(3, 3, 1), 5, 6));
	// level 10, multiclassed at 5: caps 5,5,4,4,3,3
	assert(fit(c(5, 5, 4, 4, 3, 3), 5, 10)); assert(!fit(c(5, 5, 5), 5, 10)); assert(fit(c(1, 2, 5), 5, 10));
	assert(fit(c(4), 8, 8)); assert(!fit(c(5), 8, 8));
});
