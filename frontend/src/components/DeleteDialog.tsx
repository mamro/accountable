import { useDeletePreview, useRemove, type Resource } from "../api/hooks";
import { describeDelete, type DeleteKind } from "../lib/text";
import { Dialog } from "./Dialog";
import { FormError } from "./Field";

const KIND: Record<Resource, DeleteKind> = {
  organizations: "organization",
  contacts: "contact",
  deals: "deal",
};

export function DeleteDialog({
  resource,
  id,
  name,
  onClose,
  onDeleted,
}: {
  resource: Resource;
  id: number;
  name: string;
  onClose: () => void;
  onDeleted?: () => void;
}) {
  const preview = useDeletePreview(resource, id);
  const remove = useRemove(resource);
  const kind = KIND[resource];

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()} title={`Delete ${name}?`}>
      <p className="text-body" data-testid="delete-summary">
        {preview.isLoading
          ? "Checking what is linked…"
          : preview.data
            ? describeDelete(kind, name, preview.data)
            : "Could not check what is linked."}
      </p>
      <p className="mt-2 text-sm text-muted">This cannot be undone.</p>
      <FormError message={remove.error?.message} />
      <div className="mt-5 flex justify-end gap-2">
        <button type="button" className="btn btn-secondary" onClick={onClose}>
          Cancel
        </button>
        <button
          type="button"
          className="btn btn-danger"
          disabled={!preview.data || remove.isPending}
          onClick={() =>
            remove.mutate(id, {
              onSuccess: () => {
                onClose();
                onDeleted?.();
              },
            })
          }
        >
          Delete
        </button>
      </div>
    </Dialog>
  );
}

export function DeleteActivityDialog({ id, onClose }: { id: number; onClose: () => void }) {
  const remove = useRemove("activities");
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()} title="Delete this activity?">
      <p className="text-body">Deleting it does not delete anything else.</p>
      <FormError message={remove.error?.message} />
      <div className="mt-5 flex justify-end gap-2">
        <button type="button" className="btn btn-secondary" onClick={onClose}>
          Cancel
        </button>
        <button
          type="button"
          className="btn btn-danger"
          disabled={remove.isPending}
          onClick={() => remove.mutate(id, { onSuccess: onClose })}
        >
          Delete
        </button>
      </div>
    </Dialog>
  );
}
