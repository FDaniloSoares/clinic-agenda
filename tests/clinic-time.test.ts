import { describe, expect, it } from "vitest";

import {
  clinicDateTimeToDate,
  clinicTimeToUtcTime,
  formatInClinicTime,
  getClinicDayRange,
  utcTimeToClinicTime,
} from "@/helpers/clinic-time";

describe("clinic time", () => {
  it("reads date and time in São Paulo", () => {
    const date = clinicDateTimeToDate("2030-01-07", "09:00:00");
    expect(date.toISOString()).toBe("2030-01-07T12:00:00.000Z");
    expect(formatInClinicTime(date, "YYYY-MM-DD HH:mm")).toBe(
      "2030-01-07 09:00",
    );
  });

  it("covers the whole clinic day", () => {
    const { start, end } = getClinicDayRange("2030-01-07");
    expect(start.toISOString()).toBe("2030-01-07T03:00:00.000Z");
    expect(end.toISOString()).toBe("2030-01-08T02:59:59.999Z");
  });

  it("converts doctor hours to UTC and back, including past midnight UTC", () => {
    expect(clinicTimeToUtcTime("08:00:00")).toBe("11:00:00");
    expect(clinicTimeToUtcTime("22:00:00")).toBe("01:00:00");
    expect(utcTimeToClinicTime("11:00:00")).toBe("08:00:00");
    expect(utcTimeToClinicTime("01:00:00")).toBe("22:00:00");
  });
});
