# 13. Macros, símbolos y cajetines

## Macros

Una **macro** es un trozo de esquema para reutilizar: un arranque de motor, un circuito de parada de
emergencia, una salida con variador.

### Crear una macro

1. Selecciona el circuito en el esquema (selección por ventana).
2. Botón derecho ▸ **Crear macro a partir de la selección…** (o desde la pestaña *Macros* de la biblioteca).
3. Escribe nombre, categoría y descripción.

### Insertar una macro

1. En la pestaña **Macros** de la biblioteca haz clic en la macro.
2. Haz clic en la página: el punto pulsado es la esquina superior izquierda del circuito.

Al insertarla **se renumeran siglas, números de hilo, bornes, canales PLC y cables**; la bobina y los
contactos copiados juntos siguen enlazados. Las macros están en la biblioteca personal, disponibles en todos
los proyectos, y se intercambian como archivos `.ecmacro` (*Archivo ▸ Importar ▸ Macros…* y el botón de
exportación en la pestaña *Macros*).

## Editor de componentes

El editor dibuja un componente desde cero o modifica uno existente: símbolos básicos, símbolos personales,
componentes importados de QElectroTech o de EPLAN, incluidas las cajas negras de los artículos EDZ.

![El editor de componentes](../img/en/editor-simboli.png)

*El guardamotor 3P abierto en el editor: a la izquierda los objetos que añadir, en el centro el dibujo con
los puntos de conexión, a la derecha las propiedades.*

- En el esquema: botón derecho en el componente ▸ **Modificar el componente…**. En la biblioteca:
  **Nuevo símbolo…**, o botón derecho en un símbolo.
- Elige un objeto en el panel de la izquierda y haz clic (o arrastra) en el dibujo:

| Grupo | Objetos |
|---|---|
| *Gráfico* | línea, polilínea (clic en cada vértice, doble clic o Intro para terminar), rectángulo, círculo, elipse, arco, texto fijo |
| *Puntos de conexión* | conexión, entrada, salida, borne: en la rejilla de 4 mm, con designación (`13`, `A1`) y dirección del hilo |
| *Textos del componente* | sigla, descripción, datos técnicos, fabricante, tipo, código de pedido, artículo, función (=), ubicación (+), notas |

- Los **textos del componente** muestran en el esquema los datos del dispositivo (propiedades, artículo,
  función y ubicación). La descripción y los datos técnicos colocados aquí no se repiten debajo de la sigla.
- *Seleccionar y mover*: clic para seleccionar, arrastra para mover, **Supr** para eliminar. Las medidas y
  los ángulos se corrigen en el panel de la derecha.
- A la derecha también nombre, categoría, **letra** IEC 81346, **función** (dispositivo, bobina con
  referencias cruzadas, contacto NA/NC/conmutado, borne) y descripción.
- La rueda del ratón hace zoom.

### Guardar

| Comando | Efecto |
|---|---|
| **Guardar** | mismo nombre: el símbolo cambia en la biblioteca personal y en **todos los componentes del esquema** que lo usan |
| **Guardar como…** | nombre nuevo: un símbolo más en la biblioteca personal; el esquema no cambia |

Los símbolos básicos no se sobrescriben: *Guardar* crea una copia personal con el mismo nombre, que los
sustituye en los componentes del proyecto y también en la biblioteca, en la misma casilla: al tomarlo de
nuevo de la biblioteca se obtiene la versión modificada. *Volver al símbolo básico* (en el editor) devuelve
el original a la biblioteca. La caja negra modificada de un artículo EPLAN sigue siendo el
símbolo de ese artículo. Al usarlo en un proyecto, el símbolo se copia en el archivo `.ecad`.

## Encontrar símbolos en una biblioteca grande

- **Búsqueda**: además del nombre, la carpeta y la función busca en la descripción, el número IEC 60617,
  las *Palabras clave*, el fabricante y la serie, y en los **artículos vinculados**. Escribiendo
  `3RT2015` o `Siemens` se encuentra el símbolo que usan esos artículos.
- **Filtros**: *Función* y *Fabricante* (indicado en el símbolo o, si falta, el de los artículos
  vinculados) funcionan junto con la búsqueda. La raíz **Por fabricante** del árbol agrupa los símbolos
  por fabricante y serie.
- **Orden**: *Por carpetas* (predeterminado), *Usados recientemente*, *Más usados en el proyecto*,
  *Modificados recientemente*, *Nunca usados en el proyecto*.
- **En el editor de símbolos**: *Palabras clave* (separadas por comas), *Fabricante* y *Serie*, solo para
  símbolos de un fabricante (por ejemplo el frontal de una tarjeta PLC). Los códigos de los fabricantes
  van en los artículos: el recuadro **Artículos vinculados** muestra los que usan el símbolo y *Vincular
  artículos existentes…* abre la lista de la biblioteca de artículos, con búsqueda, para elegir uno o
  varios; *Nuevo artículo vinculado…* crea uno con código, fabricante y descripción; la ✕ junto a un
  artículo lo desvincula.
- **Revisar la biblioteca…** (menú de la *Biblioteca personal* o ventana de la comunidad): muestra los
  símbolos sin función, sin puntos de conexión, sin descripción o duplicados. *Asignar las funciones
  propuestas* los completa de una vez, *Unificar duplicados…* los reúne, *Editar* abre el editor.

## Biblioteca de la comunidad

La biblioteca [OpenWiring-library](https://github.com/elconfa/OpenWiring-library) reúne **símbolos**,
**cajetines** y **artículos** compartidos por los usuarios, con licencia **CC BY 4.0**, en carpetas
separadas (`symbols/`, `titleblocks/`, `parts/`). La galería está en
[elconfa.com/OpenWiring-library](https://elconfa.com/OpenWiring-library/).

Se abre con *Biblioteca de la comunidad…* en la biblioteca de símbolos, en la vista *Artículos* o con
*Comunidad…* junto a los cajetines en las propiedades de la página. Arriba se elige *Descargar* o
*Compartir* y el tipo: *Símbolos*, *Cajetines*, *Artículos*.

**Descargar.** Se muestran los elementos nuevos y los actualizados respecto a los tuyos, con vista previa,
autor, búsqueda y filtro por fabricante. *Instalar*:
- los **símbolos** van a la carpeta **Comunidad** de la biblioteca personal; si has modificado un símbolo
  instalado y sale una versión nueva, se instala como copia;
- los **cajetines** se añaden a los cajetines personales;
- los **artículos** se añaden a la biblioteca de artículos y traen consigo su símbolo vinculado. Un código
  que ya tienes no se sobrescribe.

No hace falta una cuenta de GitHub. Los elementos se ofrecen tal cual: revísalos antes de usarlos, y los
datos de los artículos en la documentación del fabricante.

**Compartir.** *Compartir en la comunidad…* (en la biblioteca) o *Compartir…* (en el editor de símbolos)
muestra, para cada tipo, los elementos creados o modificados por ti que aún no están en la biblioteca; la
elección se mantiene al cambiar de tipo y se envía todo junto. Escribe el nombre del autor, marca la
**declaración** y elige cómo enviar:

- **Desde el navegador**: la aplicación copia el texto al portapapeles y abre el formulario *New submission*
  en GitHub. Pega, marca la declaración y envía. Solo hace falta una cuenta de GitHub en el navegador.
- **Con la cuenta de GitHub vinculada**: *Vincular la cuenta de GitHub…* muestra un código que se escribe
  en la página de GitHub; tras la autorización la aplicación crea la pull request por sí sola. La clave de
  acceso la cifra el sistema; *Desvincular* la borra.

Cada envío se revisa automáticamente (formato, licencia, duplicados) y entra en la biblioteca solo tras la
aprobación del responsable.

**Cambios posteriores.** Un elemento enviado queda vinculado a su copia en la biblioteca: hasta que se
aprueba aparece como *enviado, pendiente de aprobación*; si luego lo modificas aparece como *modificado* y
se envía como **actualización** del mismo elemento, no como uno nuevo. Lo mismo vale para los elementos
instalados desde la comunidad y modificados por ti; si el autor es otro, tu versión entra como elemento
nuevo.

**Qué se puede compartir.**
- **Símbolos** dibujados por ti. Los importados de EPLAN o de catálogos de fabricantes (EDZ, EPLAN Data
  Portal, DXF), de QElectroTech o de esquemas PDF no se pueden enviar: la aplicación los muestra en gris
  con el motivo; en las propiedades del símbolo su procedencia es de solo lectura. Para los demás símbolos
  *Referencia / procedencia* es un campo libre para el documento del que has tomado los datos (por ejemplo
  el manual y la página): acompaña al símbolo en la biblioteca. Un DXF dibujado por ti (por ejemplo en AutoCAD) se puede compartir si al importarlo eliges
  *dibujo DXF mío (no de un fabricante)*; la elección también se cambia en *Procedencia* en las propiedades
  del símbolo.
- **Cajetines** dibujados por ti, sin logotipo, nombres de empresas ni datos de clientes: la aplicación
  muestra los textos fijos que hay que revisar. Los cajetines incluidos en el programa no se envían.
- **Artículos** escritos por ti: se envían código, fabricante, tipo, descripción, dimensiones, uso de los
  bornes y símbolo vinculado, **nunca** precios, proveedores, fotos, fichas técnicas ni atributos de los
  catálogos. Los artículos importados de EDZ, XML, tarifas o Excel no se pueden enviar. Un artículo
  vinculado a un símbolo personal trae consigo el símbolo, si se puede compartir.

**Quien envía es responsable**: declara haber dibujado o escrito los elementos o tener derecho a
compartirlos. El responsable de la biblioteca no verifica los derechos y retira enseguida un elemento si
recibe una denuncia fundada (formulario *Report an item* del repositorio).

## Componentes de QElectroTech

*Archivo ▸ Importar ▸ Símbolos QElectroTech…* (o *Importar componentes…* en la biblioteca) lee los
componentes de [QElectroTech](https://qelectrotech.org): archivos `.elmt`, proyectos `.qet` con sus
elementos, o archivos `.zip` o `.7z` de carpetas enteras, como la colección oficial descargada de GitHub.

- Se convierte el gráfico (líneas, rectángulos, círculos, elipses, arcos, polígonos, textos) con los bornes
  y su nombre.
- El tipo se convierte en la función: bobina con referencias cruzadas, contacto NA/NC con numeración
  automática, borne, punto de interrupción.
- La letra de la sigla viene del tipo y del nombre: interruptores y seccionadores **Q**, fusibles y relés
  térmicos **F**, bobinas **K**.
- La escala es 10 px = 4 mm; los bornes fuera de la rejilla se llevan a la rejilla con un breve tramo de
  unión, así los hilos se enganchan.
- Los componentes quedan en la biblioteca personal; cuando insertas uno, se copia en el proyecto.

> **Atención**: en GitHub descarga el archivo real con *Raw* o *Download raw file*. Guardando la página web
> se obtiene un archivo HTML que no contiene el componente.

La colección de QElectroTech es © The QElectroTech team, licencia CC-BY 3.0: el uso en los esquemas es
libre; OpenWiring no incluye sus símbolos, los importas tú.

## Cajetines incluidos

Además de *Estándar*, *Con tabla de revisiones* y *Compacto*, el programa incluye seis cajetines completos,
pensados para distintos tipos de trabajo:

| Cajetín | Para |
|---|---|
| *ISO 7200 (normativo)* | el cajetín de los dibujos técnicos según ISO 7200 |
| *Industrial detallado* | esquemas industriales, con tabla de revisiones y recuadros para fecha, dibujante y verificación |
| *Máquina (EN 60204-1)* | equipo eléctrico de las máquinas |
| *Instalación civil (DM 37/08)* | instalaciones eléctricas civiles, con los datos exigidos para la declaración de conformidad |
| *Cuadro eléctrico (EN 61439)* | cuadros de baja tensión |
| *Automatización con firmas* | instalaciones de automatización, con las casillas de las firmas |

Se eligen en las propiedades del proyecto (*Cajetín ▸ Modelo*) o en las de una página. Los campos particulares de
cada modelo (por ejemplo `{campo:Matricola}`) aparecen en las *Propiedades del proyecto*, listos para rellenar. De
cada cajetín incluido se puede elegir *Personalizar…* y partir de ese dibujo.

## Cajetines personalizados

También se puede dibujar el cajetín de la propia empresa.

![El editor de cajetines](../img/en/editor-cartiglio.png)

*El cajetín estándar abierto en el editor, con la lista de marcadores a la derecha.*

1. *Proyecto ▸ Cajetín: personalizar o dibujar…*, o *Personalizar…* / *Nuevo…* en las propiedades del
   proyecto.
2. Dibuja con líneas, rectángulos, círculos, textos y el **área del logotipo**. El área del cajetín es de
   390 × 35 mm.
3. En los textos usa los **marcadores**: un clic en un marcador de la lista lo añade al texto seleccionado.
4. *Vista previa con datos* muestra el cajetín relleno con los datos del proyecto.
5. **Guardar y usar en el proyecto**.

### Marcadores

| Marcador | Valor |
|---|---|
| `{ditta}`, `{indirizzo}` | empresa y dirección |
| `{progetto}`, `{descrizione}`, `{cliente}`, `{autore}`, `{data}`, `{disegno}`, `{revisione}` | datos del proyecto |
| `{pagina}`, `{titolo}` | número y título de la página |
| `{n}`, `{totale}` | posición de la página y número de páginas (`{n}/{totale}`) |
| `{luogo}`, `{luogo_nome}` | ubicación de la página |
| `{campo1}`, `{campo:Commessa}` | campos adicionales |
| `{prop:Empresa.Pedido}` | propiedad definida por el usuario del proyecto o de la página ([capítulo 4](04-progetto-e-pagine.md#propiedades-definidas-por-el-usuario)) |
| `{rev1.indice}`, `{rev1.descrizione}`… | últimas revisiones |

Un valor de reserva se escribe después de una barra: `{cliente|—}`. El valor de reserva puede contener a su vez
un marcador: `{campo:Macchina|{progetto}}` escribe el campo *Macchina* y, si está vacío, el nombre del proyecto. Un texto con todos los marcadores vacíos
no se imprime.

### Importar un cajetín desde DXF

**Importar DXF…** en el editor lleva al modelo un cajetín dibujado en AutoCAD o en otro CAD: líneas,
polilíneas, círculos, arcos, textos y bloques. Los atributos se convierten en marcadores (PROGETTO →
`{progetto}`, DATA → `{data}`, FOGLIO → `{pagina}`…). Si es más grande que el área del cajetín, se reduce a
escala.

Los cajetines guardados quedan en la biblioteca personal para todos los proyectos y se copian en el archivo
del proyecto. Cada página puede usar un cajetín distinto; el cajetín vale en pantalla, en el PDF y en el DXF.
