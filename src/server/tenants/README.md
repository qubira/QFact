# Tenants / Emisores

Alta y gestión de tenants (cuentas cliente de QUBIRA) y emisores (RUCs).

Incluye el cifrado por sobres (envelope encryption) de credenciales SOL y certificado
digital antes de persistirlos: AES-256-GCM con una Data Key por secreto, envuelta por
la Master Key (variable de entorno en Render). Ver `key_version` en el esquema para
soportar rotación sin downtime.

Regla dura: ningún valor descifrado (clave SOL, password del .pfx, la Master Key)
puede llegar a un log, mensaje de error o excepción no controlada.
