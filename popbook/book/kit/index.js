// The kit: every piece a moment may place. A moment file can only use these ids.
import * as bridge from './bridge.js';
import * as figure from './figure.js';
import * as scenery from './scenery.js';
import * as traffic from './traffic.js';
import * as filoli from './filoli.js';
import * as baytrail from './baytrail.js';
import * as pano from './panorama.js';
import * as pano2 from './panorama2.js';
import * as cafe from './cafe.js';
import * as airport from './airport.js';
import * as castle from './castle.js';
import * as billboard from './billboard.js';
import * as desert from './desert.js';
import * as canyon from './canyon.js';
import * as studio from './studio.js';

export const KIT = {
  // Side-bound V-fold panorama (book.binding 'side'). Only these pieces are allowed in a side-bound moment;
  // declare(spec, book) tells the validator which V-folds and slots a piece is made of.
  'vfold-layer': { build: pano.vfoldLayer, panorama: true, declare: pano.declares.vfoldLayer, about: 'A V-fold layer across the gutter: printed bands (waves, hills, flat, city) and small glued cards (a sailboat). Both halves face the reader as a shallow V.' },
  'v-box': { build: pano.vBox, panorama: true, declare: pano.declares.vBox, about: 'Two parallel V-folds joined by platforms: the suspension bridge (front and back elevations, deck, tower struts), thread cables, static low-relief cars, lamps.' },
  'deck-figure': { build: pano.deckFigure, panorama: true, declare: pano.declares.deckFigure, about: 'The figure facing the reader, glued behind the front railing of a v-box on a spacer card.' },
  'fog-lever': { build: pano.fogLever, panorama: true, declare: pano.declares.fogLever, about: 'Pull-tab at the reader\'s edge driving a lever on a rivet: a vellum fog card swings up over a layer\'s ridge. The pin shows in an arc slot.' },
  'sky-dial': { build: pano.skyDial, panorama: true, declare: pano.declares.skyDial, about: 'A volvelle riveted behind a layer: sun and moon. Turning it drives Day / Night (onThemeChange).' },
  'layer-slider': { build: pano.layerSlider, panorama: true, declare: pano.declares.layerSlider, about: 'A card (the sailboat) riding a slit along one half of a V-fold layer. Idle drift; the reader can drag it along the slit.' },
  'vfold-wrap': { build: pano2.vfoldWrap, panorama: true, declare: pano2.declares2.vfoldWrap, about: 'Turns an old wall piece (estate, pumpkin-arch, far-shore, shore-rocks, shrub-bank, trail-post, trail-lamps) into V-fold layers split at the crease. Declare each layer in fold.' },
  'layer-figure': { build: pano2.layerFigure, panorama: true, declare: pano2.declares2.layerFigure, about: 'The figure facing the reader, a step behind a layer (in its opening); her forearm waves on a brad (idle). tap: true lets the reader tap her for a big wave.' },
  'layer-rider': { build: pano2.layerRider, panorama: true, declare: pano2.declares2.layerRider, about: 'A rider on a bike in a slit along one half of a layer: rides by herself; a pull-tab lets the reader ride her. Poke: bell.' },
  'layer-roller': { build: pano2.layerRoller, panorama: true, declare: pano2.declares2.layerRoller, about: 'A pumpkin rolling along a slit on one half of a layer (idle); drag to roll it.' },
  'string-lights-v': { build: pano2.stringLightsV, panorama: true, declare: pano2.declares2.stringLights, about: 'Posts on layers joined by fixed-length threads with bulbs; twinkle at night.' },
  'revolving-picture': { build: pano2.revolvingPicture, panorama: true, declare: pano2.declares2.revolving, about: 'Nister revolving picture on a layer: tap the wheel to spin it, or pull its rim tab, and the plain pumpkin turns into a carved jack-o-lantern.' },
  'bat-lever': { build: pano2.batLever, panorama: true, declare: pano2.declares2.batLever, about: 'Pull-tab at the reader\'s edge: two bats swing up behind a layer, the second a beat later.' },
  'coil-gull': { build: pano2.coilGull, panorama: true, declare: pano2.declares2.coilGull, about: 'A paper gull on a paper coil spring: bobs (idle); tap to bounce.' },
  'shop-front': { build: cafe.shopFront, panorama: true, declare: cafe.declares3.shopFront, about: 'A café front as a V-fold layer: stone pier, sign band, storefront glass lit at night, a glass double door. Pull-tab (or tap the door): the leaves swing open and the figure is in the doorway with her cup. On its own: steam rises off the cup sign, and she lifts her cup now and then.' },
  'cafe-patio': { build: cafe.cafePatio, panorama: true, declare: cafe.declares3.cafePatio, about: 'A café patio as a V-fold layer: an umbrella over a table and two chairs on one half, a young tree in a planter on the other. Tap the umbrella: the canopy spins on its pole. On its own: the tree\'s crown sways.' },
  'gate-plane': { build: airport.gatePlane, panorama: true, declare: airport.declares4.gatePlane, about: 'The apron outside a gate window as a V-fold layer: a jet bridge with its gate sign, a paper airliner parked nose-in, a baggage tug with two carts, a light mast. Pull-tab: the jet bridge pulls in from the door, then a pushback tug backs the plane straight along its slit, tail first; let go and it all runs back. On its own: the tug shuttles its carts, the beacon blinks.' },
  'travelers': { build: airport.travelers, panorama: true, declare: airport.declares4.travelers, about: 'Strangers in a terminal on a layer: people at the glass with their backs to the reader, people walking past pulling a carry-on; warm pools of light on the floor at night. On their own: the walkers cross out and back.' },
  'castle': { build: castle.castle, panorama: true, declare: castle.declares4.castle, about: 'A fairy-tale castle as two V-fold layers: curtain wall, gatehouse and round towers in front, the keep and its tall spire behind; pastel stone, cone roofs, gold finials, pennants. Pull-tab: the portcullis rises and the gate swings open. Tap: the windows light one after another and the pennants snap. On its own: the pennants flutter. Night: lit windows, a soft glow on the walls, or coloured floodlight from below (uplight).' },
  'billboard': { build: billboard.billboard, panorama: true, declare: billboard.declares4.billboard, about: 'Billboards as a V-fold layer: boards on posts (or an overhead sign on a truss), each with one face or cut into tri-vision louvers that turn one after another to the next face. Tap a board: it turns, or its showing face runs its moves. Drag: a pull-tab (optional) turns every board with it; with drag: true a stroke across any board turns them all as a set, louver after louver (past half way they finish, else fall back; arrow keys too), and a tab then becomes the switch for the set, staying out for the second face and following the boards. On its own: the boards turn every few seconds (unless every is 0); groups in the showing face wave (a hand), look (eyes glance round) and blink now and then, each on its own clock; at night catwalk lamps light the faces, a screen board lights itself. The artwork (colours, text, SVG paths, shapes) comes from the moment.' },
  'cactus-garden': { build: desert.cactusGarden, panorama: true, declare: desert.declares5.cactusGarden, about: 'A desert garden as a V-fold layer: saguaros, organ pipe clumps, pale columns, prickly pear, golden barrels, agaves, palo verde trees and rocks, printed and die-cut. Optional: clouds that drift on their own, garden lights that wash the plants warm at night, and a living succulent wheel on a post: drag it round and its rings of rosettes turn, each at its own rate; a tap spins it once; an optional pull-tab turns it like a rack on a gear and springs back. Also optional: a few small butterflies that wander about the plants on their own. Tap a cloud: it puffs up.' },
  'slot-canyon': { build: canyon.slotCanyon, panorama: true, declare: canyon.declares6.slotCanyon, about: 'A slot canyon as V-fold layers, one behind another like a tunnel book: sandstone walls on either half, die-cut along the slot with bulges, alcoves and an overhanging lip, printed with striations that follow the slot. Tap the walls: sunlight pours down into the slot and the walls glow orange from the back of the canyon to the front, then it ebbs (it can light other slot-canyon pieces too); at night it pours moonlight. Each wall and each side has its own shape. On their own: the glow breathes slowly.' },
  'utv': { build: canyon.utv, panorama: true, declare: canyon.declares6.utv, about: 'An off-road side-by-side on a V-fold layer of red dirt and sage brush (and a small juniper): printed in side view with its roll cage and knobby tyres caked in red dirt, standing in a slit along one half. On its own it idles and drives slowly out and back, turning at the ends; each pull of the tab at the reader\'s edge drives it a slit\'s length on, and it stays where you leave it. Night: headlight and tail light.' },
  'studio-layer': { build: studio.studioLayer, panorama: true, declare: studio.declares7.studioLayer, about: 'A bright home studio as a V-fold layer, printed and die-cut: a white wall with tall windows (daylight by day, deep blue at night) and items along it: a trestle desk, an all-in-one monitor that glows at night, a wooden hand mannequin (tap: it waves), a cactus, a pencil cup, a mug with steam rising off it, an open pine shelf with a lamp, a snake plant on a stool, a pine console with a print, a ficus whose crown sways, a folding chair, a tall arc floor lamp whose shade glows at night, and a shipping box on the floor that a pull-tab (or a tap) opens on a coffee bag rising out, a new roaster each pull. The monitor is a flip clock screensaver showing the reader\'s time (tap: it flips to the date), a tap switches the arc lamp, and a tap on the shelf\'s red headphones sends paper music notes floating up.' },
  'ground:studio-side': { print: studio.studioSidePrint.print, about: 'Side-bound studio floor: herringbone parquet over both pages and a jute rug.' },
  'ground:canyon-side': { print: canyon.canyonSidePrint.print, about: 'Side-bound slot canyon floor: pale sand with wind ripples, a trodden lane and footprints down the gutter.' },
  'ground:desert-side': { print: desert.desertSidePrint.print, about: 'Side-bound desert garden ground: red gravel with stones, a concrete path with scored joints down the gutter.' },
  'ground:cafe-side': { print: cafe.cafeSidePrint.print, about: 'Side-bound café ground: scored sidewalk, kerb and parking lot at the reader\'s edge, a mulch bed behind the wall.' },
  'ground:filoli-side': { print: pano2.filoliSidePrint.print, about: 'Side-bound Filoli ground: field, mown path down the gutter, forecourt, hedges.' },
  'ground:baytrail-side': { print: pano2.baytrailSidePrint.print, about: 'Side-bound Bay Trail ground: bay behind the shore, grass, the trail across both pages.' },
  'ground:gg-side': { print: pano.ggSidePrint.print, about: 'Ground printer for the side-bound Golden Gate: the bay in front, the ocean beyond the Gate, SF and Marin shores.' },
  'suspension-bridge': { build: bridge.build, about: 'Floating-layer bridge across the gutter: towers, deck, thread cables. Hero.' },
  'walker': { build: figure.build, about: 'Tiny paper person standing on a host piece walkway. Poses: walk, stand, wave.' },
  'deck-traffic': { build: traffic.build, about: '2 to 4 folded-box cars on a hidden belt inside a host deck, both directions. Lights at night. Idle loop.' },
  'wave-strips': { build: scenery.waves, about: 'Parallel wavy water walls on either page.' },
  'vfold-hill': { build: scenery.vfoldHill, about: 'V-fold hill across the gutter, visible centre crease.' },
  'fog-bank': { build: scenery.fog, about: 'Vellum fog walls on a slider. Idle breath. Action: roll.' },
  'skyline': { build: scenery.skyline, about: 'One parallel wall of buildings, windows light at night.' },
  'sailboat': { build: scenery.sailboat, about: 'Folded-box hull and sail in a slot. Idle drift. The reader can drag it along the slot.' },
  'moon': { build: scenery.moon, about: 'Paper moon on a slider strip: hidden behind a layer by day, rises at night. Shows the real phase.' },
  'hill-layers': { build: scenery.hills, about: 'Parallel hill walls with soft silhouettes, layered in depth.' },
  // Filoli, Woodside (Halloween 2026).
  'ground:filoli': { print: filoli.groundPrinter('filoli').print, about: 'Ground printer: golden field, mown path to the arch, gravel forecourt, hedges.' },
  'grass-tufts': { build: filoli.grassTufts, about: 'Dry grass cards pinned at the base; a small sway. Role: ground.' },
  'estate': { build: filoli.estate, about: 'Far-page backdrop: tree line, hipped roof with chimneys, brick facade whose windows light at night.' },
  'pumpkin-arch': { build: filoli.pumpkinArch, about: 'Two die-cut straw arch cards with puffy card pumpkins glued on. Hero.' },
  'figure-front': { build: filoli.figureFront, about: 'The figure facing the reader between two walls; the waving forearm is on a brad.' },
  'gauze-curtain': { build: filoli.gauzeCurtain, about: 'Vellum gauze on a wood frame; tattered strips swing (idle).' },
  'string-lights': { build: filoli.stringLights, about: 'Posts on both pages joined by fixed-length threads with bulbs; twinkle at night.' },
  'pumpkin-patch': { build: filoli.pumpkinPatch, about: 'Hay bales, a jack-o-lantern that glows at night, a pumpkin that rolls in a slot. Action: roll.' },
  'paper-bats': { build: filoli.paperBats, about: 'Bats on wire sliders hidden behind the house by day, raised at night. Role: sky.' },
  // Bay Trail, Foster City (Nov 7 2026).
  'ground:baytrail': { print: filoli.groundPrinter('baytrail').print, about: 'Ground printer: bay on the far page; shore, golden grass and the curving trail (with its belt slots) on the near page.' },
  'drift-water': { build: baytrail.driftWater, about: 'Wave strips, each in its own short slot: a slow drift (idle). Role: ground.' },
  'far-shore': { build: baytrail.farShore, about: 'Hazy hill walls across the water plus a low town strip whose lights come on at night.' },
  'shore-rocks': { build: baytrail.shoreRocks, about: 'Die-cut rock clusters with printed stones along the waterline. Role: ground.' },
  'shrub-bank': { build: baytrail.shrubBank, about: 'Golden shrub walls with dry-grass spikes; they hide the ends of a belt.' },
  'trail-post': { build: baytrail.trailPost, about: 'Wooden trail marker with two little wordless signs.' },
  'trail-lamps': { build: baytrail.trailLamps, about: 'Lamp posts; heads glow and pool light on the trail at night.' },
  'bike-rider': { build: baytrail.bikeRider, about: 'A rider on a bike on a hidden belt loop along the trail (near lane out, far lane back). Wheels, cranks, knees on brads. Headlight at night. Poke: bell hop.' },
  'gull': { build: baytrail.gull, about: 'Paper gull on a wire gliding along a slot over the water. Role: sky.' },
};

// Popbook's own pieces live in extra.js (popbook's file; the export from the portfolio adds these lines).
import { EXTRA } from './extra.js';
for (const id of Object.keys(EXTRA)) if (id in KIT) throw new Error(`kit: extra.js redefines ${id}`);
Object.assign(KIT, EXTRA);
