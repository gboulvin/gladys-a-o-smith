# A. O. Smith

Calentadores Wi-Fi A. O. Smith: temperatura objetivo, modo, agua caliente, vacaciones. La integración usa la **nube** de A. O. Smith (sin acceso local), como la integración de Home Assistant que reproduce.

## Instalación

1. En Gladys, abra **Integraciones** y luego la tienda de integraciones externas.
2. Busque **A. O. Smith** y haga clic en **Instalar**.
3. Espere a que arranque el contenedor: la integración aparece en la lista.

## Configuración

Abra la pestaña **Configuración** y rellene:

- **Correo** y **Contraseña**: la cuenta de la app móvil de A. O. Smith (los calentadores deben estar ya registrados en ella).
- **Unidad de temperatura**: Celsius o Fahrenheit, tal como se muestra en Gladys.
- **Intervalo de actualización**: frecuencia de lectura de la nube (300 s por defecto, mínimo un minuto). Todos los calentadores se leen en una sola llamada.
- **Duración de vacaciones**: días que dura un modo vacaciones o invitados cuando no se indica duración (14 por defecto).

Guarde y use **Probar la conexión**: muestra cuántos calentadores se encontraron.

## Uso

Cada calentador de la cuenta aparece en la pestaña Descubrimiento. Ofrece:

- **Temperatura objetivo** (ajustable);
- **Modo** (ajustable): `0` eléctrico (estándar), `1` bomba de calor (eficiencia), `2` híbrido, `3` vacaciones, `4` invitados. Un calentador solo acepta los modos que ofrece;
- **Agua caliente restante**, en porcentaje (solo lectura).

Vacaciones es el modo `3`, durante el número de días configurado. La nube no informa del estado de calentamiento.

## Escenas y paneles

Disparadores:

- **Modo cambiado**: un calentador cambió de modo (filtro por calentador y nuevo modo; variables `mode` y `previous_mode`). Un cambio hecho desde Gladys no lo dispara.
- **Calentador sin conexión**: un calentador perdió la conexión con la nube.

Acciones:

- **Ajustar la temperatura objetivo**, **Cambiar el modo** (con duración en días para vacaciones e invitados) y **Actualizar los calentadores**.

Widget **Calentadores**: temperatura, agua caliente, modo y conexión de cada calentador, y un botón de actualización.

## Ayuda

¿Una pregunta o un problema? Pregunte en el [foro de la comunidad Gladys](https://community.gladysassistant.com) o abra una issue en el [repositorio de GitHub](https://github.com/gboulvin/gladys-a-o-smith/issues).
