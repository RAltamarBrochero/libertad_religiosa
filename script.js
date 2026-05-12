// Visor PDF con PDF.js: renderizado vertical página a página
pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/2.10.377/pdf.worker.min.js';

const url = 'libertad.pdf'; // Coloca 'libertad.pdf' en la misma carpeta que index.html
const container = document.querySelector('.pdf-container');
const prevBtn = document.getElementById('prev');
const nextBtn = document.getElementById('next');

let pdfDoc = null;
let currentPageIndex = 0; // 0-based
let isScrolling = false;

function updateButtons() {
    prevBtn.disabled = currentPageIndex <= 0;
    nextBtn.disabled = !pdfDoc || currentPageIndex >= pdfDoc.numPages - 1;
}

async function renderAllPages() {
    const pdf = await pdfjsLib.getDocument(url).promise;
    pdfDoc = pdf;
    container.innerHTML = ''; // limpiar

    // Renderizar páginas en orden
    for (let i = 1; i <= pdf.numPages; i++) {
        const page = await pdf.getPage(i);

        // Obtener viewport base para detectar orientación
        const baseViewport = page.getViewport({ scale: 1 });
        let rotate = page.rotate || 0;

        // Si la página es horizontal, rotar 90 grados para que se vea vertical
        if (baseViewport.width > baseViewport.height) {
            rotate = (rotate + 90) % 360;
        }

        // Escalar para ajustar al ancho del contenedor
        const containerWidth = Math.min(container.clientWidth, 900);
        // Usa viewport sin escala para calcular escala necesaria
        const unscaled = page.getViewport({ scale: 1, rotation: rotate });
        const scale = (containerWidth - 20) / unscaled.width; // -20 para márgenes
        const viewport = page.getViewport({ scale: scale, rotation: rotate });

        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');
        canvas.height = viewport.height;
        canvas.width = viewport.width;
        canvas.dataset.pageNumber = i - 1; // índice 0-based

        // Renderizar la página en el canvas
        await page.render({ canvasContext: ctx, viewport: viewport }).promise;

        container.appendChild(canvas);
    }

    updateButtons();
}

function scrollToPage(index) {
    const canvases = container.querySelectorAll('canvas');
    if (!canvases[index]) return;
    isScrolling = true;
    canvases[index].scrollIntoView({ behavior: 'smooth', block: 'start' });
    currentPageIndex = index;
    updateButtons();
    // evitar múltiples scrolls rápidos
    setTimeout(() => { isScrolling = false; }, 600);
}

prevBtn.addEventListener('click', () => {
    if (currentPageIndex <= 0) return;
    scrollToPage(currentPageIndex - 1);
});

nextBtn.addEventListener('click', () => {
    if (!pdfDoc || currentPageIndex >= pdfDoc.numPages - 1) return;
    scrollToPage(currentPageIndex + 1);
});

// Soporte rueda: cada giro mueve una página (con debounce)
let wheelTimeout = null;
container.addEventListener('wheel', (e) => {
    e.preventDefault();
    if (isScrolling) return;
    clearTimeout(wheelTimeout);
    wheelTimeout = setTimeout(() => { isScrolling = false; }, 400);
    if (e.deltaY > 10) {
        // siguiente
        if (currentPageIndex < pdfDoc.numPages - 1) scrollToPage(currentPageIndex + 1);
    } else if (e.deltaY < -10) {
        if (currentPageIndex > 0) scrollToPage(currentPageIndex - 1);
    }
}, { passive: false });

// Inicializar
renderAllPages().catch(err => {
    console.error('Error cargando PDF:', err);
    container.innerHTML = '<p style="color:darkred">No se pudo cargar el PDF. Asegúrate de que "libertad.pdf" esté en la misma carpeta.</p>';
});

// Detectar el canvas visible y actualizar currentPageIndex al hacer scroll manual
let scrollDetectTimeout = null;
container.addEventListener('scroll', () => {
    if (isScrolling) return; // ya controlado por scrollToPage
    clearTimeout(scrollDetectTimeout);
    scrollDetectTimeout = setTimeout(() => {
        const canvases = container.querySelectorAll('canvas');
        let nearest = 0;
        let minDist = Infinity;
        const top = container.scrollTop;
        canvases.forEach((c, idx) => {
            const offset = c.offsetTop - top;
            const dist = Math.abs(offset);
            if (dist < minDist) { minDist = dist; nearest = idx; }
        });
        currentPageIndex = nearest;
        updateButtons();
    }, 120);
});
