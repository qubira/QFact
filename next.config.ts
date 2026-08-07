import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // pdfkit carga sus archivos .afm de fuentes estándar con rutas relativas a
  // su propio __dirname en tiempo de ejecución; si Next lo empaqueta/traza
  // como el resto del código, esas rutas se rompen (ENOENT buscando
  // Helvetica.afm). Al marcarlo externo, Next lo deja como un require()
  // normal de Node contra node_modules, donde esos archivos sí existen.
  serverExternalPackages: ["pdfkit"],
};

export default nextConfig;
