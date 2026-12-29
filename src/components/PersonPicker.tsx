import { Check, ChevronDown } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { matches } from "@/lib/search";
import { cn } from "@/lib/utils";
import type { User } from "@/services/signflow";

/**
 * Выбор сотрудника с поиском по имени, должности и почте.
 *
 * Без `value` поле остаётся пустым после выбора — так людей добавляют в список.
 */
export function PersonPicker({
  id,
  people,
  value,
  onSelect,
  placeholder = "Выбрать сотрудника",
  className,
}: {
  id: string;
  people: User[];
  value?: string;
  onSelect: (id: string) => void;
  placeholder?: string;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");

  const selected = people.find((u) => u.id === value);
  const found = people.filter((u) => matches(query, u.full_name, u.position, u.email));

  const toggle = (next: boolean) => {
    setOpen(next);
    if (next) setQuery("");
  };

  return (
    <Popover open={open} onOpenChange={toggle}>
      <PopoverTrigger asChild>
        <Button
          id={id}
          type="button"
          variant="outline"
          role="combobox"
          aria-expanded={open}
          className={cn("w-full justify-between px-3 font-normal", className)}
        >
          <span className={cn("truncate", !selected && "text-muted-foreground")}>
            {selected
              ? [selected.full_name, selected.position].filter(Boolean).join(" — ")
              : placeholder}
          </span>
          <ChevronDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        className="w-[var(--radix-popover-trigger-width)] min-w-[260px] p-0"
      >
        {/* Отбор свой: встроенный ищет буквы вразброс и находит лишних людей. */}
        <Command shouldFilter={false}>
          {/* Мельче 16px iPhone приближает страницу при вводе. */}
          <CommandInput
            value={query}
            onValueChange={setQuery}
            placeholder="Имя или должность"
            className="text-base sm:text-sm"
          />
          <CommandList className="max-h-[min(300px,calc(var(--radix-popover-content-available-height)-3rem))]">
            <CommandEmpty>Никого не найдено</CommandEmpty>
            <CommandGroup>
              {found.map((user) => (
                <CommandItem
                  key={user.id}
                  value={user.id}
                  onSelect={() => {
                    onSelect(user.id);
                    setOpen(false);
                  }}
                >
                  <div className="min-w-0 flex-1">
                    <div className="break-words">{user.full_name}</div>
                    {user.position && (
                      <div className="break-words text-xs text-muted-foreground">
                        {user.position}
                      </div>
                    )}
                  </div>
                  {user.id === value && <Check className="ml-2 h-4 w-4 shrink-0" />}
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
