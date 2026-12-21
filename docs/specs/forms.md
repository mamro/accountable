# Spec: Forms

Part of the Accountable spec. The index is in `docs/spec.md`. Behaviour shared by every form. The fields are in each record's own file.

## Forms

Dialogs built on Radix Dialog (already installed), with react-hook-form and zod. Focus moves into the dialog and returns on close. Escape closes it. Errors show beside the field. Saving closes the dialog and the list refreshes; no page reload.
