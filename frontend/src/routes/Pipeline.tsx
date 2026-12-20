import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  closestCorners,
  pointerWithin,
  useDroppable,
  useSensor,
  useSensors,
  type CollisionDetection,
  type DragEndEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  type SortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useDeals, useMeta, useMoveDeal } from "../api/hooks";
import type { Deal, Stage } from "../api/types";
import { DealDialog } from "../components/forms";
import { Icon } from "../components/Icon";
import { Money } from "../components/Money";
import { LatePill, useIsLate } from "../components/Pills";
import { LoadError, Loading, PageTitle } from "../components/Shell";
import { formatDate } from "../lib/dates";
import { formatPercent } from "../lib/money";
import { columnDeals, columnTotals, dropIndex, openTotals } from "../lib/pipeline";

/** Cards do not slide aside while dragging: the drop place is read from the card under the pointer. */
const noShift: SortingStrategy = () => null;

/** With a mouse, the card under the pointer wins; with the keyboard (no pointer) the nearest corners do. */
const collisionDetection: CollisionDetection = (args) => {
  const cards = args.droppableContainers.filter((c) => !String(c.id).startsWith("col:"));
  const hits = pointerWithin({ ...args, droppableContainers: cards });
  return hits.length ? hits : closestCorners(args);
};

function CardBody({ deal, late }: { deal: Deal; late: boolean }) {
  const isOpenDeal = deal.stage !== "won" && deal.stage !== "lost";
  return (
    <>
      <div className="flex items-start justify-between gap-2">
        <Link
          to={`/deals/${deal.id}`}
          className="link font-semibold leading-snug"
          onPointerDown={(e) => e.stopPropagation()}
        >
          {deal.name}
        </Link>
        {late ? <LatePill /> : null}
      </div>
      <div className="mt-0.5 text-[13px] text-muted">{deal.organization_name}</div>
      <div className="mt-1.5 flex items-baseline justify-between text-[13px]">
        <Money value={deal.value} compact className="font-mono text-ink" />
        <span className="font-mono text-muted">{formatPercent(deal.probability)}</span>
      </div>
      <div className={`mt-0.5 text-[13px] ${late ? "font-medium text-error" : "text-muted"}`}>
        {isOpenDeal ? "Closes" : "Closed"} {formatDate(deal.close_date)}
      </div>
    </>
  );
}

function DealCard({ deal, late }: { deal: Deal; late: boolean }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: deal.id,
  });
  return (
    <li
      ref={setNodeRef}
      {...attributes}
      {...listeners}
      style={{
        transform: CSS.Transform.toString(transform),
        transition,
        opacity: isDragging ? 0.4 : 1,
      }}
      data-testid="deal-card"
      data-deal-id={deal.id}
      data-late={late}
      aria-label={`${deal.name}, ${deal.organization_name}`}
      className={`panel cursor-grab list-none px-3 py-2.5 active:cursor-grabbing ${late ? "!border-error ring-1 ring-error" : ""}`}
    >
      <CardBody deal={deal} late={late} />
    </li>
  );
}

function Column({
  stage,
  deals,
  allDeals,
  onAdd,
}: {
  stage: Stage;
  deals: Deal[];
  allDeals: Deal[];
  onAdd: () => void;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: `col:${stage.id}` });
  const isLate = useIsLate();
  const totals = columnTotals(allDeals, stage.id);
  return (
    <section
      aria-label={stage.label}
      data-stage={stage.id}
      data-testid={`column-${stage.id}`}
      className="flex min-w-[220px] flex-col"
    >
      <header className="panel mb-2.5 px-3 py-2.5">
        <div className="flex items-baseline justify-between">
          <h2 className="text-base">{stage.label}</h2>
          <span className="font-mono text-sm text-muted" data-testid="column-count">
            {totals.count}
          </span>
        </div>
        <Money value={totals.value} className="block font-mono text-[13px] text-ink" />
        <div className="text-xs text-muted">
          Expected <Money value={totals.expected} className="font-mono" />
        </div>
        <button type="button" className="link mt-1 text-[13px] font-semibold" onClick={onAdd}>
          + Add deal
        </button>
      </header>
      <SortableContext items={deals.map((d) => d.id)} strategy={noShift}>
        <ul
          ref={setNodeRef}
          className={`min-h-24 flex-1 space-y-2 rounded-xl p-1 ${isOver ? "bg-accent-tint outline-dashed outline-1 outline-accent-pale" : ""}`}
        >
          {deals.map((d) => (
            <DealCard key={d.id} deal={d} late={isLate(d)} />
          ))}
        </ul>
      </SortableContext>
    </section>
  );
}

export function PipelinePage() {
  const meta = useMeta();
  const { data: deals, error } = useDeals();
  const [moveError, setMoveError] = useState<string>();
  const [addStage, setAddStage] = useState<string>();
  const [activeId, setActiveId] = useState<number>();
  const move = useMoveDeal(setMoveError);
  const isLate = useIsLate();
  const pointer = useRef<{ x: number; y: number } | undefined>(undefined);
  useEffect(() => {
    const track = (e: PointerEvent) => {
      pointer.current = { x: e.clientX, y: e.clientY };
    };
    window.addEventListener("pointermove", track, true);
    return () => window.removeEventListener("pointermove", track, true);
  }, []);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const stages = useMemo(() => meta.data?.stages ?? [], [meta.data]);
  const columns = useMemo(
    () => Object.fromEntries(stages.map((s) => [s.id, columnDeals(deals ?? [], s.id)])),
    [stages, deals],
  );
  const open = useMemo(() => openTotals(deals ?? [], stages), [deals, stages]);

  if (error) return <LoadError message={error.message} />;
  if (!deals || !meta.data) return <Loading />;

  const active = deals.find((d) => d.id === activeId);

  const onDragEnd = ({ active: a, over, activatorEvent }: DragEndEvent) => {
    setActiveId(undefined);
    const dealId = Number(a.id);
    const moving = deals.find((d) => d.id === dealId);
    if (!moving) return;
    let stage: string;
    let index: number;
    const point = pointer.current;
    if (!(activatorEvent instanceof KeyboardEvent) && point) {
      // Mouse or touch: read the drop place from where the card was let go, using what is on screen.
      const { x, y } = point;
      const columnEl = [...document.querySelectorAll<HTMLElement>("[data-stage]")].find((el) => {
        const r = el.getBoundingClientRect();
        return x >= r.left && x <= r.right;
      });
      if (!columnEl?.dataset.stage) return;
      stage = columnEl.dataset.stage;
      const middles = [...columnEl.querySelectorAll<HTMLElement>("[data-deal-id]")]
        .filter((el) => Number(el.dataset.dealId) !== dealId)
        .map((el) => {
          const r = el.getBoundingClientRect();
          return r.top + r.height / 2;
        });
      index = dropIndex(middles, y);
    } else {
      // Keyboard: the library has moved the card over another card or a column.
      if (!over) return;
      const overId = String(over.id);
      if (overId.startsWith("col:")) {
        stage = overId.slice(4);
        index = columns[stage].filter((d) => d.id !== dealId).length;
      } else {
        const target = deals.find((d) => d.id === Number(overId));
        if (!target) return;
        stage = target.stage;
        index = columns[stage].findIndex((d) => d.id === target.id);
      }
    }
    if (moving.stage === stage && columns[stage].findIndex((d) => d.id === dealId) === index)
      return;
    setMoveError(undefined);
    move.mutate({ id: dealId, stage, index });
  };

  return (
    <>
      <PageTitle>Pipeline</PageTitle>
      <div
        className="panel mb-4 grid grid-cols-3 divide-x divide-hairline py-3.5"
        aria-label="Open pipeline totals"
      >
        {[
          ["Open value", <Money key="v" value={open.value} />, "open-value"],
          ["Expected revenue", <Money key="e" value={open.expected} />, "open-expected"],
          ["Open deals", String(open.count), "open-count"],
        ].map(([label, value, testid]) => (
          <div key={String(label)} className="px-5">
            <div className="text-[13px] text-muted">{label}</div>
            <div className="font-mono text-2xl font-medium text-ink" data-testid={String(testid)}>
              {value}
            </div>
          </div>
        ))}
      </div>

      {moveError ? (
        <p
          role="alert"
          className="mb-3 flex items-center gap-2 rounded-lg border border-error bg-surface px-3 py-2 text-error"
        >
          <Icon name="arrow" className="h-4 w-4" /> {moveError} The card is back where it was.
        </p>
      ) : null}

      <DndContext
        sensors={sensors}
        collisionDetection={collisionDetection}
        onDragStart={(e: DragStartEvent) => setActiveId(Number(e.active.id))}
        onDragEnd={onDragEnd}
        onDragCancel={() => setActiveId(undefined)}
      >
        <div className="grid grid-cols-[repeat(6,minmax(220px,1fr))] gap-3 overflow-x-auto pb-4">
          {stages.map((s) => (
            <Column
              key={s.id}
              stage={s}
              deals={columns[s.id]}
              allDeals={deals}
              onAdd={() => setAddStage(s.id)}
            />
          ))}
        </div>
        <DragOverlay>
          {active ? (
            <div className="panel cursor-grabbing px-3 py-2.5 shadow-lifted">
              <CardBody deal={active} late={isLate(active)} />
            </div>
          ) : null}
        </DragOverlay>
      </DndContext>

      {addStage ? <DealDialog stage={addStage} onClose={() => setAddStage(undefined)} /> : null}
    </>
  );
}
