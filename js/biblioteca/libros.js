/* Áreas de especialización como librero: cada área es un libro de su color y
   el grosor del lomo es su cantidad de proyectos; entre ellos hay libros de
   relleno, sin nombre, con el isotipo del ICAP.
   Al tocar un libro, sale del estante y se abre en la columna de la derecha:
   a la izquierda la portadilla, a la derecha la descripción, las cifras, los
   proyectos más recientes y las áreas con que más se trabaja. Para pasar a
   otro libro se da vuelta una hoja (flechas, teclado, tocando la página o
   tocando otro libro del estante). */
ICAP.libros = (() => {
  const areas = ICAP.ETIQUETAS;
  const ABRIR = 1100; // ms, igual que la transición de .libro3d y .tapa
  const HOJA = 1000; // ms, igual que la animación de .hoja
  const angosto = matchMedia('(max-width: 700px)');
  const apilado = matchMedia('(max-width: 1180px)');
  const LOGO = 'assets/img/icap-logo-mark.png';

  const cuantos = areas.map((a) => ICAP.proyectosDeEtiquetas([a.id]).length);
  const maxCuantos = Math.max(...cuantos);
  let abierto = -1;
  let pasando = false;
  let timer = null;

  // Alturas fijas pero desparejas.
  const desparejo = (n) => Math.sin(n * 12.9898) * 0.5 + 0.5;
  const alto = (i) => 178 + Math.round(desparejo(i) * 50);
  const ancho = (i) => 40 + Math.round((cuantos[i] / maxCuantos) * 34);
  // Sobre colores claros el texto va oscuro.
  const tinta = (hex) => {
    const [r, g, b] = [1, 3, 5].map((k) => parseInt(hex.slice(k, k + 2), 16));
    return 0.299 * r + 0.587 * g + 0.114 * b > 165 ? '#2B1A00' : '#fff';
  };
  const colores = (a) => `--c:${a.color};--tinta:${tinta(a.color)}`;

  // Los de relleno van en navy y celeste del ICAP y son más angostos que los de
  // las áreas.
  const RELLENO = ['#003366', '#5E87AE', '#0B4F8A', '#9FC6E8', '#1D4D7A', '#7FA6C9'];

  // Tres niveles de tres nichos. Cada nicho indica hacia qué lado se acomodan
  // sus libros y cuáles lleva: áreas ('l' y su índice) y relleno ('r'). El
  // reparto cuida que el ancho total de cada nicho quepa en su espacio.
  const NICHOS = [
    { lado: 'inicio', cosas: ['l0', 'l1', 'r'] },
    { lado: 'centro', cosas: ['r', 'l2', 'r'] },
    { lado: 'fin', cosas: ['r', 'l3', 'l4'] },
    { lado: 'inicio', cosas: ['l5', 'r', 'l6'] },
    { lado: 'centro', cosas: ['r', 'l7', 'l8'] },
    { lado: 'fin', cosas: ['l9', 'r', 'r'] },
    { lado: 'inicio', cosas: ['l10', 'r', 'l11'] },
    { lado: 'centro', cosas: ['r', 'l12', 'r'] },
    { lado: 'fin', cosas: ['r', 'l13'] },
  ];

  function libroHtmlEstante(i) {
    const a = areas[i];
    return `
      <button type="button" class="libro" data-i="${i}" style="${colores(a)};--ancho:${ancho(i)}px;--alto:${alto(i)}px"
        aria-label="${a.nombre}, ${cuantos[i]} proyectos">
        <span class="lomo">
          <span class="lomo-banda"></span>
          <span class="lomo-titulo">${a.nombre}</span>
          <i data-lucide="${a.ic}"></i>
          <span class="lomo-banda"></span>
        </span>
      </button>`;
  }

  // Los de relleno resaltan las áreas al tocarlos. Son decorativos, así que
  // quedan fuera del orden del teclado y de los lectores de pantalla.
  function rellenoHtml(n) {
    const color = RELLENO[n % RELLENO.length];
    const claro = tinta(color) !== '#fff';
    return `
      <button type="button" class="relleno${claro ? ' claro' : ''}" tabindex="-1" aria-hidden="true"
        style="--c:${color};--tinta:${tinta(color)};--ancho:${26 + Math.round(desparejo(n + 40) * 10)}px;--alto:${170 + Math.round(desparejo(n + 7) * 58)}px">
        <span class="lomo">
          <span class="lomo-banda"></span>
          <img src="${LOGO}" alt="" draggable="false">
          <span class="lomo-banda"></span>
        </span>
      </button>`;
  }

  // Un libro de área salta (.saltando en libros.css). Si ya está saltando,
  // termina su salto; al pasar el puntero por varios queda una estela.
  const SALTO = 750; // ms, igual que la animación salto
  function saltar(lomo, demora = 0) {
    if (lomo.classList.contains('saltando') || ICAP.sinMovimiento) return;
    lomo.style.setProperty('--demora', `${demora}ms`);
    lomo.classList.add('saltando');
    setTimeout(() => lomo.classList.remove('saltando'), demora + SALTO);
  }

  // Resaltar: los de relleno se apagan y las áreas saltan una por una, en orden.
  const PASO = 90;
  let resaltando = null;
  function resaltar() {
    const librero = ICAP.$('#estante');
    clearTimeout(resaltando);
    librero.classList.add('resaltando');
    document.querySelectorAll('.libro').forEach((l) => saltar(l, +l.dataset.i * PASO));
    resaltando = setTimeout(() => librero.classList.remove('resaltando'), areas.length * PASO + SALTO + 400);
  }

  // Indicación de la columna derecha mientras no hay libro abierto.
  const introHtml = () => `
    <small class="li-kicker">Biblioteca de áreas</small>
    <h3>Abra un libro</h3>
    <span class="li-filete"></span>
    <p>Toque cualquier libro con nombre para abrirlo aquí. Con las flechas, el teclado o tocando la página pasa de un área a otra.</p>
    <dl class="li-cifras">
      <div><dt>Áreas</dt><dd>${areas.length}</dd></div>
      <div><dt>Proyectos</dt><dd>${ICAP.PROYECTOS.length}</dd></div>
    </dl>`;

  function pintarEstante() {
    let rellenos = 0;
    const cosaHtml = (cosa) => (cosa === 'r' ? rellenoHtml(rellenos++) : libroHtmlEstante(+cosa.slice(1)));
    ICAP.$('#estante').innerHTML = NICHOS.map((n) => `
      <div class="nicho ${n.lado}">${n.cosas.map(cosaHtml).join('')}</div>`).join('');
    ICAP.$('#lectorIntro').innerHTML = introHtml();
    ICAP.$('#estante').addEventListener('mouseover', (e) => {
      // Sólo al entrar al libro, no al moverse entre sus partes.
      const lomo = e.target.closest('.libro');
      if (lomo && !lomo.contains(e.relatedTarget)) saltar(lomo);
    });
    ICAP.$('#estante').addEventListener('click', (e) => {
      if (e.target.closest('.relleno')) return resaltar();
      const libro = e.target.closest('.libro');
      if (!libro) return;
      const i = +libro.dataset.i;
      if (abierto === -1) abrir(i);
      else pasar(i, i > abierto);
    });
  }

  function vecinos(i) {
    const id = areas[i].id;
    return areas
      .map((b, j) => ({ j, n: j === i ? 0 : ICAP.PROYECTOS.filter((p) => p.etiquetas.includes(id) && p.etiquetas.includes(b.id)).length }))
      .filter((v) => v.n)
      .sort((x, y) => y.n - x.n)
      .slice(0, 3);
  }

  // Página izquierda: la portadilla.
  function izquierdaHtml(i) {
    const a = areas[i];
    return `
      <img class="agua" src="${LOGO}" alt="" draggable="false">
      <small>Área de especialización</small>
      <span class="filete"></span>
      <strong>${a.nombre}</strong>
      <i data-lucide="${a.ic}"></i>
      <em>Instituto Centroamericano<br>de Administración Pública</em>`;
  }

  // Página derecha: el texto del área.
  function derechaHtml(i) {
    const a = areas[i];
    const proyectos = ICAP.proyectosDeEtiquetas([a.id]);
    const clientes = new Set(proyectos.map((p) => p.cliente)).size;
    const enCurso = proyectos.filter(ICAP.enCurso).length;
    const fila = (nombre, valor) => `<tr><th scope="row">${nombre}</th><td>${valor}</td></tr>`;
    const recientes = [...proyectos].sort((x, y) => y.desde.localeCompare(x.desde)).slice(0, 3).map((p) => `
      <li><span title="${p.titulo}">${p.titulo}</span><span>${p.desde.slice(0, 4)}</span></li>`).join('');
    const relacionados = vecinos(i).map((v) => `
      <li><button type="button" class="ir-libro" data-i="${v.j}">${areas[v.j].nombre}</button>
        <span>${v.n} en común</span></li>`).join('');
    return `
      <span class="cabecera">Asistencia técnica · ICAP</span>
      <h3>${a.nombre}</h3>
      <p class="capitular">${a.desc}</p>
      <table class="cifras-libro">
        <caption>En cifras</caption>
        ${fila('Proyectos de la última década', proyectos.length)}
        ${fila('Clientes institucionales', clientes)}
        ${fila('Proyectos en curso', enCurso)}
      </table>
      ${recientes ? `<h4>Proyectos recientes</h4><ul class="recientes">${recientes}</ul>` : ''}
      ${relacionados ? `<h4>Se trabaja junto a</h4><ul class="relacionados">${relacionados}</ul>` : ''}`;
  }

  function libroHtml(i) {
    const a = areas[i];
    return `
      <div class="libro3d" style="${colores(a)}">
        <div class="pagina-der cara-der pasable adelante">${derechaHtml(i).replace('<h3>', '<h3 id="libroTitulo">')}</div>
        <span class="cinta" aria-hidden="true"></span>
        <div class="tapa">
          <div class="tapa-frente">
            <span class="tapa-marco"></span>
            <strong>${a.nombre}</strong>
            <span class="tapa-filete"></span>
            <img src="${LOGO}" alt="" draggable="false">
          </div>
          <div class="tapa-dorso cara-izq pasable atras">${izquierdaHtml(i)}</div>
        </div>
      </div>
      <div class="lectura-barra">
        <button type="button" class="lectura-boton" data-paso="-1" aria-label="Área anterior"><i data-lucide="chevron-left"></i></button>
        <button type="button" class="lectura-boton" data-cerrar aria-label="Cerrar libro"><i data-lucide="x"></i></button>
        <button type="button" class="lectura-boton" data-paso="1" aria-label="Área siguiente"><i data-lucide="chevron-right"></i></button>
      </div>`;
  }

  function marcarLomo(i) {
    document.querySelectorAll('.libro').forEach((l) => l.classList.toggle('afuera', +l.dataset.i === i));
  }

  function abrir(i) {
    clearTimeout(timer);
    abierto = i;
    marcarLomo(i);
    const libro = ICAP.$('#libroAbierto');
    libro.innerHTML = libroHtml(i);
    ICAP.iconos();
    ICAP.$('#lectorIntro').hidden = true;
    libro.hidden = false;
    const l3d = libro.querySelector('.libro3d');
    l3d.classList.add('cerrado');
    // Dos cuadros: se pinta el libro cerrado y luego se anima la apertura.
    requestAnimationFrame(() => requestAnimationFrame(() => l3d.classList.remove('cerrado')));
    // Si el lector está debajo del librero, se desplaza hasta él.
    if (apilado.matches) libro.scrollIntoView({ block: 'center', behavior: ICAP.sinMovimiento ? 'auto' : 'smooth' });
  }

  // Pasar a otro libro con el lector abierto: se cambia el contenido de abajo
  // y encima se da vuelta una hoja con la página vieja de un lado y la nueva
  // del otro. Hacia adelante gira la hoja derecha; hacia atrás, la izquierda.
  function pasar(destino, adelante) {
    if (pasando || destino === abierto) return;
    const l3d = ICAP.$('#libroAbierto .libro3d');
    const antes = { izq: l3d.querySelector('.cara-izq').innerHTML, der: l3d.querySelector('.cara-der').innerHTML.replace(' id="libroTitulo"', '') };
    const colorAntes = l3d.getAttribute('style');
    const a = areas[destino];

    abierto = destino;
    marcarLomo(destino);
    l3d.setAttribute('style', colores(a));
    l3d.querySelector('.cara-izq').innerHTML = izquierdaHtml(destino);
    l3d.querySelector('.cara-der').innerHTML = derechaHtml(destino).replace('<h3>', '<h3 id="libroTitulo">');
    l3d.querySelector('.tapa-frente strong').textContent = a.nombre;
    l3d.querySelector('.cara-der').scrollTop = 0;

    if (angosto.matches || ICAP.sinMovimiento) {
      l3d.querySelector('.cara-der').classList.remove('aparece');
      void l3d.offsetWidth;
      l3d.querySelector('.cara-der').classList.add('aparece');
      ICAP.iconos();
      return;
    }

    pasando = true;
    const nueva = { izq: izquierdaHtml(destino), der: derechaHtml(destino) };
    // La hoja que gira y, debajo de ella, la página vieja del lado que todavía no se tapa.
    const hoja = adelante
      ? `<div class="hoja-fija cara-izq" style="${colorAntes}">${antes.izq}</div>
         <div class="hoja adelante">
           <div class="hoja-frente cara-der" style="${colorAntes}">${antes.der}</div>
           <div class="hoja-dorso cara-izq" style="${colores(a)}">${nueva.izq}</div>
         </div>`
      : `<div class="hoja-fija cara-der" style="${colorAntes}">${antes.der}</div>
         <div class="hoja atras">
           <div class="hoja-frente cara-izq" style="${colorAntes}">${antes.izq}</div>
           <div class="hoja-dorso cara-der" style="${colores(a)}">${nueva.der}</div>
         </div>`;
    l3d.insertAdjacentHTML('beforeend', hoja);
    ICAP.iconos();
    timer = setTimeout(() => {
      l3d.querySelectorAll('.hoja, .hoja-fija').forEach((h) => h.remove());
      pasando = false;
    }, HOJA);
  }

  const paso = (n) => pasar((abierto + n + areas.length) % areas.length, n > 0);

  function cerrar() {
    if (abierto === -1) return;
    const i = abierto;
    abierto = -1;
    pasando = false;
    clearTimeout(timer);
    const l3d = ICAP.$('#libroAbierto .libro3d');
    l3d.querySelectorAll('.hoja, .hoja-fija').forEach((h) => h.remove());
    l3d.classList.add('cerrado', 'saliendo');
    timer = setTimeout(() => {
      ICAP.$('#libroAbierto').hidden = true;
      ICAP.$('#lectorIntro').hidden = false;
      const lomo = ICAP.$(`.libro[data-i="${i}"]`);
      lomo.classList.remove('afuera');
      lomo.focus({ preventScroll: true });
    }, ICAP.sinMovimiento ? 0 : ABRIR * 0.7);
  }

  function escucharLectura() {
    ICAP.$('#libroAbierto').addEventListener('click', (e) => {
      if (e.target.closest('[data-cerrar]')) return cerrar();
      const boton = e.target.closest('[data-paso]');
      if (boton) return paso(+boton.dataset.paso);
      const ir = e.target.closest('.ir-libro');
      if (ir) return pasar(+ir.dataset.i, +ir.dataset.i > abierto);
      const pagina = e.target.closest('.pasable');
      if (pagina && !e.target.closest('button, a')) paso(pagina.classList.contains('adelante') ? 1 : -1);
    });
    // El teclado sólo pasa páginas cuando el foco está en el librero o en el libro.
    ICAP.$('#areas').addEventListener('keydown', (e) => {
      if (abierto === -1) return;
      if (e.key === 'Escape') cerrar();
      if (e.key === 'ArrowRight') paso(1);
      if (e.key === 'ArrowLeft') paso(-1);
    });
  }

  function iniciar() {
    pintarEstante();
    escucharLectura();
  }

  return { iniciar };
})();
