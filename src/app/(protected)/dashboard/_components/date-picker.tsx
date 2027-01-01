"use client";

import { addMonths, format, isValid, parseISO, subDays } from "date-fns";
import { Calendar as CalendarIcon } from "lucide-react";
import { createParser, useQueryState } from "nuqs";
import React from "react";
import { DateRange } from "react-day-picker";

import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { cn } from "@/lib/utils";

// nuqs' parseAsIsoDate reads the day as UTC midnight, which the calendar shows as
// the previous day in Brazil. Read and write it as a local calendar day instead.
const parseAsLocalDate = createParser({
  parse: (value) => {
    const date = parseISO(value);
    return isValid(date) ? date : null;
  },
  serialize: (date: Date) => format(date, "yyyy-MM-dd"),
  eq: (a, b) => a.getTime() === b.getTime(),
});

export function DatePicker({
  className,
}: React.HTMLAttributes<HTMLDivElement>) {
  const [from, setFrom] = useQueryState(
    "from",
    // same default as the redirect in dashboard/page.tsx: 10 days ago
    parseAsLocalDate.withDefault(subDays(new Date(), 10)),
  );

  const [to, setTo] = useQueryState(
    "to",
    parseAsLocalDate.withDefault(addMonths(new Date(), 1)),
  );

  const date = {
    from,
    to,
  };

  const handleDateSelect = (dateRange: DateRange | undefined) => {
    if (dateRange?.from) {
      setFrom(dateRange.from, {
        shallow: false, // reload the page
      });
    }
    if (dateRange?.to) {
      setTo(dateRange.to, {
        shallow: false, // reload the page
      });
    }
  };

  return (
    <div className={cn("grid gap-2", className)}>
      <Popover>
        <PopoverTrigger asChild>
          <Button
            id="date"
            variant={"outline"}
            className={cn(
              "justify-start text-left font-normal",
              !date && "text-muted-foreground",
            )}
          >
            <CalendarIcon />
            {date?.from ? (
              date.to ? (
                <>
                  {format(date.from, "LLL dd, y")}{" "}
                  -{" "}
                  {format(date.to, "LLL dd, y")}
                </>
              ) : (
                format(date.from, "LLL dd, y")
              )
            ) : (
              <span>Pick a date</span>
            )}
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-auto p-0" align="start">
          <Calendar
            initialFocus
            mode="range"
            defaultMonth={date?.from}
            selected={date}
            onSelect={handleDateSelect}
            numberOfMonths={2}
          />
        </PopoverContent>
      </Popover>
    </div>
  );
}
