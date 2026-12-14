import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { userApi } from "@/lib/api";
import { toast } from "@/hooks/use-toast";

export interface Address {
  id: string;
  fullName: string;
  phone: string;
  addressLine1: string;
  addressLine2?: string;
  city: string;
  state: string;
  pinCode: string;
  addressType: "HOME" | "OFFICE";
  isDefault: boolean;
  _count?: { orders: number };
}
const fields = [
  ["fullName", "Full name", "name"],
  ["phone", "Mobile number", "tel-national"],
  ["addressLine1", "Street address", "address-line1"],
  ["addressLine2", "Landmark (optional)", "address-line2"],
  ["city", "City", "address-level2"],
  ["state", "State", "address-level1"],
  ["pinCode", "PIN code", "postal-code"],
] as const;

export function AddressBook({ addresses, reload }: { addresses: Address[]; reload: () => Promise<void> }) {
  const [editing, setEditing] = useState<Address | "new" | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const current = editing && editing !== "new" ? editing : null;
  async function change(action: () => Promise<unknown>, message: string) {
    setBusy(true);
    setError("");
    try {
      await action();
      setEditing(null);
      await reload();
      toast({ title: message });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to update address. Try again.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="space-y-4">
      <div className="flex justify-between items-center">
        <h2 className="font-oswald text-xl">Delivery addresses</h2>
        {!editing && (
          <Button
            onClick={() => {
              setEditing("new");
              setError("");
            }}
            disabled={busy}
          >
            Add address
          </Button>
        )}
      </div>
      {error && (
        <p role="alert" className="text-red-400">
          {error}
        </p>
      )}
      {editing ? (
        <form
          key={current?.id || "new"}
          className="rounded-xl p-4 border grid gap-4 sm:grid-cols-2"
          onSubmit={(e) => {
            e.preventDefault();
            const form = new FormData(e.currentTarget);
            const data = {
              ...Object.fromEntries(Array.from(form.entries()).map(([key, value]) => [key, String(value).trim()])),
              isDefault: current?.isDefault || form.has("isDefault"),
            };
            change(
              () => (current ? userApi.updateAddress(current.id, data) : userApi.addAddress(data)),
              "Address saved",
            );
          }}
        >
          {fields.map(([key, label, autoComplete]) => {
            const phone = key === "phone",
              pin = key === "pinCode";
            return (
              <label className="text-sm space-y-1" key={key}>
                <span>{label}</span>
                <Input
                  name={key}
                  autoComplete={autoComplete}
                  required={key !== "addressLine2"}
                  defaultValue={current?.[key] || ""}
                  type={phone ? "tel" : "text"}
                  inputMode={phone || pin ? "numeric" : "text"}
                  maxLength={phone ? 10 : pin ? 6 : 160}
                  pattern={phone ? "[6-9][0-9]{9}" : pin ? "[0-9]{6}" : undefined}
                  minLength={key === "addressLine1" ? 5 : key === "addressLine2" ? 0 : 2}
                />
              </label>
            );
          })}
          <label className="text-sm">
            Address type
            <select
              name="addressType"
              defaultValue={current?.addressType}
              className="mt-1 block bg-background border rounded-md w-full h-10 px-2"
            >
              <option value="HOME">Home</option>
              <option value="OFFICE">Office</option>
            </select>
          </label>
          <label className="flex gap-2 items-center text-sm">
            <input
              type="checkbox"
              name="isDefault"
              defaultChecked={current?.isDefault || !addresses.length}
              disabled={current?.isDefault}
            />
            Default for checkout
          </label>
          <div className="flex gap-2 sm:col-span-2">
            <Button disabled={busy}>Save address</Button>
            <Button
              disabled={busy}
              variant="outline"
              type="button"
              onClick={() => {
                setEditing(null);
                setError("");
              }}
            >
              Cancel
            </Button>
          </div>
        </form>
      ) : (
        <div className="grid sm:grid-cols-2 gap-4">
          {!addresses.length && <p className="text-muted-foreground">Save an address for faster checkout.</p>}
          {addresses.map((a) => (
            <article key={a.id} className="rounded-xl border bg-card p-4 space-y-2 break-words text-sm">
              <div className="flex justify-between gap-2">
                <strong>{a.fullName}</strong>
                <span className="text-primary text-xs">
                  {a.addressType}
                  {a.isDefault ? " · Default" : ""}
                </span>
              </div>
              <p>{[a.addressLine1, a.addressLine2, a.city, a.state, a.pinCode].filter(Boolean).join(", ")}</p>
              <p>{a.phone}</p>
              <div className="flex flex-wrap gap-x-4 items-center">
                {!a.isDefault && (
                  <button
                    disabled={busy}
                    className="text-primary py-2"
                    onClick={() => change(() => userApi.defaultAddress(a.id), "Default address updated")}
                  >
                    Make default
                  </button>
                )}
                {a._count?.orders ? (
                  <span className="text-muted-foreground text-xs">
                    Saved with past orders. Add a new address to change delivery details.
                  </span>
                ) : (
                  <>
                    <button
                      disabled={busy}
                      className="py-2"
                      onClick={() => {
                        setEditing(a);
                        setError("");
                      }}
                    >
                      Edit
                    </button>
                    <button
                      disabled={busy}
                      className="text-red-400 py-2"
                      onClick={() => {
                        if (window.confirm("Remove this address?"))
                          change(() => userApi.deleteAddress(a.id), "Address removed");
                      }}
                    >
                      Remove
                    </button>
                  </>
                )}
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
