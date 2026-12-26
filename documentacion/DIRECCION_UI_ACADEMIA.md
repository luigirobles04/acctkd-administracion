# Dirección UI · Módulo academia ACCTKD

## Referencia del reel (Facebook)

El video de **Super Ventas Digitales** promociona un sistema con el mensaje **«Tu academia de Taekwondo, bajo control»** — el mismo enfoque visual y de copy que [Koryo App](https://koryoapp.com/). Captura de referencia: `documentacion/ref-koryo-dashboard.png`.

**No copiamos marca ajena.** Replicamos el **patrón de diseño**:

| Elemento | Material Symbols (actual) | Estilo objetivo (referencia) |
|----------|---------------------------|-------------------------------|
| Menú lateral | Icono gris, una sola línea | **Caja 32×32** pastel + icono Lucide de color |
| KPIs inicio | Números en cards iOS | **4 tarjetas** con icono grande arriba |
| Alumnos | Texto “6º kup” | **`CinturonBadge`**: franja con color BD + “Cinta verde · 6º kup”; negro/dan con franja dorada |
| Grados (menú) | `award` genérico | **SVG cinturón anudado** (como Koryo) en caja morada |
| Sidebar | Claro / iOS | **Oscuro (#0f1729)** + ítem activo resaltado |
| Carga | Spinner | **Skeleton** en listas y dashboard |

## Librería de iconos

- **Producción:** `lucide-react` (mismo trazo que la maqueta HTML).
- **Cinturones:** componente `CinturonBadge` (color desde `grado_marcial.color_cinturon`), no icono genérico.
- **Material Symbols:** solo acciones pequeñas (cerrar, buscar, más opciones).

## Mapa módulo → Lucide → color

| Módulo | Lucide | Fondo | Trazo |
|--------|--------|-------|-------|
| Inicio | `layout-dashboard` | `#dbeafe` | `#2563eb` |
| Asistencia | `calendar-check` | `#ccfbf1` | `#0d9488` |
| Alumnos | `users` | `#dbeafe` | `#2563eb` |
| Pagos | `wallet` | `#dcfce7` | `#16a34a` |
| Grados / exámenes | `BeltKnotIcon` (SVG) + KPIs usan `award` | `#f3e8ff` | `#9333ea` |
| Sedes / turnos | `building-2` | `#e0e7ff` | `#4f46e5` |
| Maestros | `graduation-cap` | `#fce7f3` | `#db2777` |
| Reportes | `bar-chart-3` | `#ffedd5` | `#ea580c` |
| Recibo | `receipt` | `#dcfce7` | `#16a34a` |
| PWA | `smartphone` | `#dbeafe` | `#2563eb` |
| Tutorial | `sparkles` | `#f3e8ff` | `#9333ea` |

## Maquetas locales

1. `admin-ui-iconografia-preview.html` — catálogo Material (legacy / acciones).
2. **`admin-ui-mockup-estilo-referencia.html`** — **este es el look objetivo** del admin academia.

## Estado

Implementado en la app: `AcademyAdminLayout`, `ModuleIcon`, `CinturonBadge`, skeletons, dashboard, grados, reportes, PWA academia, tutorial, modo oscuro, atajo `/`, wizard de cobro y recibos PDF. FestCup público conserva su manifest.