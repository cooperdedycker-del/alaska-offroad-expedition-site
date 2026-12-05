const fs = require('node:fs');
const path = require('node:path');
const file = path.join('src','pages','PlanYourTrip.jsx');
const marker = 'AOE_STEP2_PHOTO_CAROUSEL_V1';
if (!fs.existsSync(file)) throw new Error('Run this script from the main website folder.');
const original = fs.readFileSync(file,'utf8');
if (original.includes(marker)) { console.log('Step 2 carousel is already installed.'); process.exit(0); }
const imageTag = /<img\s+src="\/images\/guidedday1\.png"\s+alt="Guided off-road expedition through Alaska's backcountry"\s+loading="lazy"\s+className="aspect-video w-full rounded-xl object-cover"\s*\/>/g;
const componentAnchor = 'export default function PlanYourTrip() {';
if ((original.match(imageTag)||[]).length !== 1 || original.split(componentAnchor).length !== 2 || !original.includes('Your Off-Road Expedition Is Included')) {
  throw new Error('Could not uniquely locate the current Step 2 layout. No files changed.');
}
const photos = ['guidedday1.png','Bolder creek Camp.jpg','7day.jpg','Knik .jpg','Overnight1.jpg','knik-winter-package.png'];
for (const photo of photos) if (!fs.existsSync(path.join('public','images',photo))) throw new Error('Missing image: '+photo+'. No files changed.');
const component = `// ${marker}
// Reorder or change these filenames to customize the Step 2 photo lineup.
const expeditionCarouselPhotos = ${JSON.stringify(photos,null,2)};

function ExpeditionPhotoCarousel() {
  const [slide, setSlide] = useState(0);
  const [playing, setPlaying] = useState(() => typeof window !== "undefined" && !window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const touchStart = useRef(null);
  const count = expeditionCarouselPhotos.length;
  const move = (direction) => setSlide(current => (current + direction + count) % count);
  useEffect(() => {
    if (!playing || hovered || focused || count < 2) return;
    const timer = window.setInterval(() => setSlide(current => (current + 1) % count), 5000);
    return () => window.clearInterval(timer);
  }, [playing, hovered, focused, count, slide]);

  return (
    <div className="relative min-w-0" role="region" aria-roledescription="carousel" aria-label="Alaska expedition photos"
      onMouseEnter={() => setHovered(true)} onMouseLeave={() => setHovered(false)}
      onFocus={() => setFocused(true)} onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false); }}
      onKeyDown={event => { if (event.key === "ArrowLeft" || event.key === "ArrowRight") { event.preventDefault(); move(event.key === "ArrowLeft" ? -1 : 1); } }}>
      <div className="relative aspect-video w-full overflow-hidden rounded-xl bg-neutral-900"
        onTouchStart={event => { touchStart.current = event.changedTouches[0].clientX; }}
        onTouchEnd={event => { if (touchStart.current === null) return; const distance = event.changedTouches[0].clientX - touchStart.current; touchStart.current = null; if (Math.abs(distance) > 45) move(distance > 0 ? -1 : 1); }}
        onTouchCancel={() => { touchStart.current = null; }}>
        {expeditionCarouselPhotos.map((photo, index) => (
          <img key={photo} src={"/images/" + encodeURIComponent(photo)}
            alt={index === 0 ? "Guided off-road expedition through Alaska's backcountry" : "Alaska expedition gallery photo " + (index + 1)}
            loading={index === 0 ? "eager" : "lazy"} decoding="async" draggable={false}
            aria-hidden={index !== slide}
            className={"absolute inset-0 h-full w-full object-cover transition-opacity duration-500 motion-reduce:transition-none " + (index === slide ? "opacity-100" : "opacity-0")} />
        ))}
        <button type="button" aria-label="Previous expedition photo" onClick={() => move(-1)} className="absolute left-2 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-black/65 text-2xl text-white hover:bg-black/90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-white">‹</button>
        <button type="button" aria-label="Next expedition photo" onClick={() => move(1)} className="absolute right-2 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-black/65 text-2xl text-white hover:bg-black/90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-white">›</button>
        <div className="absolute bottom-2 left-1/2 flex -translate-x-1/2 items-center gap-1 rounded-full bg-black/65 px-2 py-1">
          {expeditionCarouselPhotos.map((photo,index) => (
            <button type="button" key={photo} aria-label={"Show expedition photo " + (index + 1)} aria-pressed={slide === index} onClick={() => setSlide(index)} className="flex h-6 w-6 items-center justify-center rounded-full focus-visible:outline focus-visible:outline-2 focus-visible:outline-white">
              <span className={"h-2 w-2 rounded-full " + (slide === index ? "bg-white" : "bg-white/45")} />
            </button>
          ))}
        </div>
        <button type="button" aria-label={playing ? "Pause slideshow" : "Play slideshow"} onClick={() => setPlaying(current => !current)} className="absolute right-2 top-2 flex h-8 w-8 items-center justify-center rounded-full bg-black/65 text-sm text-white hover:bg-black/90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-white">{playing ? "Ⅱ" : "▶"}</button>
      </div>
      <span className="sr-only" aria-live={playing && !hovered && !focused ? "off" : "polite"}>Photo {slide + 1} of {count}</span>
    </div>
  );
}

`;
const result = original.replace(imageTag,'<ExpeditionPhotoCarousel />').replace(componentAnchor,component+componentAnchor);
const backup = path.join('backups','step2-photo-carousel-'+new Date().toISOString().replace(/[:.]/g,'-'));
fs.mkdirSync(backup,{recursive:true});
fs.writeFileSync(path.join(backup,'PlanYourTrip.jsx'), original);
fs.writeFileSync(file,result);
console.log('Step 2 photo carousel installed. Original photo remains first. Backup: '+backup);
console.log('Run npm run dev to preview. No deployment performed.');
