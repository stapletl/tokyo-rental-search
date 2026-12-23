import { type RefObject, useEffect, useRef, useState } from "react";
import type { SearchArgs } from "~/domain/engine/index.ts";
import { Dialog } from "~/ui/Dialog.tsx";
import { Chips, Wishes } from "./Controls.tsx";
import { FIELDS, type Field, type FieldKey, fieldValue, isTicked, otherFilters, TICKS, valueLabel, withField, withTick } from "./filters.ts";
import { useSearch } from "./SearchContext.tsx";
import { similarStations } from "./stations.ts";

const EARLIEST = "2026-12-01";
const LATEST = "2027-12-31";

/** Runs once a typed value is finished, unlike React's onChange, which runs at every letter. */
function useCommitted(input: RefObject<HTMLInputElement | null>, commit: (value: string) => void) {
  const latest = useRef(commit);
  latest.current = commit;
  useEffect(() => {
    const field = input.current;
    const done = () => field && latest.current(field.value);
    field?.addEventListener("change", done);
    return () => field?.removeEventListener("change", done);
  }, [input]);
}

function SelectField({ field, args, onChange }: { field: Field; args: SearchArgs; onChange(value: string): void }) {
  const { engine } = useSearch().catalogue;
  const value = fieldValue(field.key, args);
  const known = field.choices ? field.choices.some(([v]) => v === value) : [...engine.regions, ...engine.wards].includes(value);
  return (
    <select id={`h-${field.key}`} data-k={field.key} value={value} disabled={field.key === "max_commute_minutes" && !args.commute_to} onChange={(e) => onChange(e.target.value)}>
      <option value="">{field.none ?? "Any"}</option>
      {field.choices?.map(([v, label]) => (
        <option key={v} value={v}>
          {label}
        </option>
      ))}
      {field.key === "areas" &&
        engine.regions.map((region) => (
          <optgroup key={region} label={region}>
            <option value={region}>All of {region}</option>
            {engine.wards
              .filter((ward) => engine.wardRegion.get(ward) === region)
              .map((ward) => (
                <option key={ward}>{ward}</option>
              ))}
          </optgroup>
        ))}
      {/* The model can choose values that are not on the list. */}
      {value && !known && <option value={value}>{valueLabel(field.key, args)}</option>}
    </select>
  );
}

function StationField({ args, error, onChange }: { args: SearchArgs; error: boolean; onChange(value: string): void }) {
  const { region } = useSearch().catalogue;
  const input = useRef<HTMLInputElement>(null);
  useCommitted(input, onChange);
  const value = args.commute_to ?? "";
  useEffect(() => {
    if (input.current) input.current.value = value;
  }, [value]);
  return (
    <>
      <input
        id="h-commute_to"
        data-k="commute_to"
        ref={input}
        defaultValue={value}
        list="stations"
        placeholder="Any station"
        autoComplete="off"
        aria-describedby="h-err"
        aria-invalid={error || undefined}
      />
      <datalist id="stations">
        {region.stations.map((s) => (
          <option key={s.name} value={s.name} />
        ))}
      </datalist>
    </>
  );
}

function DateField({ args, onChange }: { args: SearchArgs; onChange(value: string): void }) {
  const input = useRef<HTMLInputElement>(null);
  useCommitted(input, onChange);
  const value = args.available_by ?? "";
  useEffect(() => {
    if (input.current) input.current.value = value;
  }, [value]);
  return <input id="h-available_by" data-k="available_by" ref={input} type="date" min={EARLIEST} max={LATEST} defaultValue={value} />;
}

/** `field`: the one to start at, for a link such as "Choose a station". */
function Form({ field: startAt }: { field?: FieldKey }) {
  const { catalogue, state, filter } = useSearch();
  const { args } = state;
  const [unknown, setUnknown] = useState<string | null>(null);
  const problem = useRef<HTMLDivElement>(null);
  const others = otherFilters(args);

  useEffect(() => {
    const field = startAt && document.getElementById(`h-${startAt}`);
    if (!field) return;
    field.scrollIntoView({ block: "center" });
    field.focus();
  }, [startAt]);
  useEffect(() => {
    if (unknown !== null) problem.current?.scrollIntoView({ block: "nearest" });
  }, [unknown]);
  // biome-ignore lint/correctness/useExhaustiveDependencies: any change of the filters clears the message
  useEffect(() => setUnknown(null), [args]);

  function change(key: FieldKey, value: string) {
    if (key !== "commute_to" || !value) return filter(withField(args, key, value));
    let station: string;
    try {
      station = catalogue.engine.station(value);
    } catch {
      return setUnknown(value);
    }
    filter({ ...args, commute_to: station });
  }

  const suggestions = unknown === null ? [] : similarStations(catalogue.region.stations, unknown);
  return (
    <div className="dbody">
      <section>
        <h3 id="f-want">What matters most?</h3>
        <Wishes className="pills" labelledBy="f-want" />
      </section>
      <section>
        <h3>Must have</h3>
        <div className="grid" id="hand">
          {FIELDS.map((field) => (
            <FieldRow key={field.key} field={field} args={args} invalid={unknown !== null} onChange={(value) => change(field.key, value)}>
              {field.key === "max_commute_minutes" && (
                <div id="h-err" role="alert" ref={problem}>
                  {unknown !== null && (
                    <>
                      <p>
                        We don't know a station called “{unknown}”. {suggestions.length ? "Did you mean one of these?" : "Pick one from the list as you type."}
                      </p>
                      {suggestions.length > 0 && (
                        <div className="ticks">
                          {suggestions.map((name) => (
                            <button
                              type="button"
                              className="pill"
                              key={name}
                              data-s={name}
                              onClick={() => {
                                filter({ ...args, commute_to: name });
                                setTimeout(() => document.getElementById("h-max_commute_minutes")?.focus());
                              }}
                            >
                              {name}
                            </button>
                          ))}
                        </div>
                      )}
                    </>
                  )}
                </div>
              )}
            </FieldRow>
          ))}
        </div>
      </section>
      <section>
        <div className="ticks" id="ticks">
          {TICKS.map(([k, label]) => (
            <label className="pill tick" key={k}>
              <input type="checkbox" data-k={k} checked={isTicked(args, k)} onChange={(e) => filter(withTick(args, k, e.target.checked))} />
              {label}
            </label>
          ))}
        </div>
      </section>
      {others.length > 0 && (
        <section id="also">
          <h3>Also set</h3>
          <Chips id="also-chips" className="ticks" keys={others} fallback="#filters .close" />
        </section>
      )}
    </div>
  );
}

function FieldRow({ field, args, invalid, onChange, children }: { field: Field; args: SearchArgs; invalid: boolean; onChange(value: string): void; children?: React.ReactNode }) {
  return (
    <>
      {/* biome-ignore lint/a11y/noLabelWithoutControl: each branch holds one field */}
      <label>
        {field.label}
        {field.key === "commute_to" ? (
          <StationField args={args} error={invalid} onChange={onChange} />
        ) : field.key === "available_by" ? (
          <DateField args={args} onChange={onChange} />
        ) : (
          <SelectField field={field} args={args} onChange={onChange} />
        )}
      </label>
      {children}
    </>
  );
}

export function FiltersDialog({ open, field, onClose, onShow }: { open: boolean; field?: FieldKey; onClose(): void; onShow(): void }) {
  const { results, filter } = useSearch();
  return (
    <Dialog id="filters" title="Filters" open={open} onClose={onClose}>
      <Form field={field} />
      <div className="dfoot">
        <button type="button" className="link" data-clear="" onClick={() => filter({})}>
          Clear all
        </button>
        <button type="button" className="go2" data-close="" id="f-show" onClick={onShow}>
          {results.showButton}
        </button>
      </div>
    </Dialog>
  );
}
