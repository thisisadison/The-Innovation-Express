import { describe, expect, it } from "vitest";
import {
  buildPaginationMeta,
  escapeLikePattern,
  parsePagination,
} from "@/lib/pagination";
import { escapeCsvCell, toCsv } from "@/lib/csv";

describe("pagination helpers", () => {
  it("clamps invalid page and pageSize values safely", () => {
    expect(parsePagination(new URLSearchParams("page=0&pageSize=500"), 20, 50)).toEqual({
      page: 1,
      pageSize: 50,
      offset: 0,
    });
    expect(parsePagination(new URLSearchParams("page=3&pageSize=15"), 20, 50)).toEqual({
      page: 3,
      pageSize: 15,
      offset: 30,
    });
    expect(parsePagination(new URLSearchParams("page=abc&pageSize=-5"), 20, 50)).toEqual({
      page: 1,
      pageSize: 20,
      offset: 0,
    });
  });

  it("computes pagination metadata accurately", () => {
    expect(buildPaginationMeta(0, 1, 20)).toEqual({
      total: 0,
      page: 1,
      pageSize: 20,
      totalPages: 1,
      hasPrev: false,
      hasNext: false,
    });
    expect(buildPaginationMeta(45, 2, 20)).toEqual({
      total: 45,
      page: 2,
      pageSize: 20,
      totalPages: 3,
      hasPrev: true,
      hasNext: true,
    });
    expect(buildPaginationMeta(45, 99, 20)).toEqual({
      total: 45,
      page: 3,
      pageSize: 20,
      totalPages: 3,
      hasPrev: true,
      hasNext: false,
    });
  });

  it("escapes SQL ILIKE wildcards", () => {
    expect(escapeLikePattern("100%_test\\a")).toBe("100\\%\\_test\\\\a");
  });
});

describe("CSV export & formula injection protection", () => {
  it("neutralizes spreadsheet formula prefixes and escapes quotes/commas", () => {
    expect(escapeCsvCell("=SUM(A1:A2)")).toBe("'=SUM(A1:A2)");
    expect(escapeCsvCell("+1234")).toBe("'+1234");
    expect(escapeCsvCell("-cmd")).toBe("'-cmd");
    expect(escapeCsvCell("@evil")).toBe("'@evil");
    expect(escapeCsvCell('hello, "world"')).toBe('"hello, ""world"""');
    expect(escapeCsvCell(null)).toBe("");
  });

  it("formats headers and rows as RFC-4180 CSV", () => {
    const out = toCsv(["action", "target"], [["AUTH_LOGIN", "user,1"]]);
    expect(out).toBe('action,target\r\nAUTH_LOGIN,"user,1"');
  });
});
