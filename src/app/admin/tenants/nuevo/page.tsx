import { AltaClienteForm } from "./AltaClienteForm";

export default function NuevoClientePage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-lg font-semibold text-gray-900">Nuevo cliente</h1>
        <p className="text-sm text-gray-500">
          Crea el tenant, su primer emisor (en Beta), series por defecto y el primer usuario.
        </p>
      </div>
      <AltaClienteForm />
    </div>
  );
}
