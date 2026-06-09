import { hoursToRad, degToRad, equatorialToXYZ } from './coordinates.js';

const CELESTIAL_SPHERE_RADIUS = 3.0;
const ECLIPTIC_OBLIQUITY = 23.4393 * Math.PI / 180;

class AsterismData {
    constructor() {
        this.stars = [];
        this.starMap = new Map();
        this.threeEnclosures = [];
        this.twentyEightMansions = [];
        this.allAsterisms = [];

        this.starRenderData = null;
        this.lineRenderData = [];
        this.mansionLabelData = [];
        this.enclosureLabelData = [];

        this.eclipticLine = null;
        this.equatorLine = null;
        this.galacticLine = null;
    }

    async loadData(starsUrl, asterismsUrl) {
        const [starsData, asterismsData] = await Promise.all([
            fetch(starsUrl).then(r => r.json()),
            fetch(asterismsUrl).then(r => r.json())
        ]);

        this.stars = starsData;
        for (const star of this.stars) {
            star.raRad = hoursToRad(star.ra);
            star.decRad = degToRad(star.dec);
            const pos = equatorialToXYZ(star.raRad, star.decRad, CELESTIAL_SPHERE_RADIUS);
            star.x = pos.x;
            star.y = pos.y;
            star.z = pos.z;
            this.starMap.set(star.id, star);
        }

        this.threeEnclosures = asterismsData.threeEnclosures || [];
        this.twentyEightMansions = asterismsData.twentyEightMansions || [];
        this.allAsterisms = [...this.threeEnclosures, ...this.twentyEightMansions];

        this._buildRenderData();
        this._buildReferenceLines();

        return this;
    }

    _buildRenderData() {
        const positions = [];
        const colors = [];
        const sizes = [];

        for (const star of this.stars) {
            positions.push(star.x, star.y, star.z);
            colors.push(...star.color);

            const size = Math.max(2.0, Math.min(12.0, 7.0 - star.mag * 1.0));
            sizes.push(size);
        }

        this.starRenderData = { positions, colors, sizes, count: this.stars.length };

        for (const asterism of this.allAsterisms) {
            if (!asterism.lines || asterism.lines.length === 0) continue;

            const linePositions = [];
            const lineColors = [];
            const color = asterism.color || [0.5, 0.7, 1.0];

            for (const line of asterism.lines) {
                const star1 = this.starMap.get(line[0]);
                const star2 = this.starMap.get(line[1]);

                if (star1 && star2) {
                    linePositions.push(star1.x, star1.y, star1.z);
                    linePositions.push(star2.x, star2.y, star2.z);
                    lineColors.push(...color, ...color);
                }
            }

            if (linePositions.length > 0) {
                this.lineRenderData.push({
                    name: asterism.name,
                    positions: linePositions,
                    colors: lineColors,
                    asterism
                });
            }
        }

        for (const mansion of this.twentyEightMansions) {
            if (mansion.position) {
                const pos = equatorialToXYZ(
                    hoursToRad(mansion.position.ra),
                    degToRad(mansion.position.dec),
                    CELESTIAL_SPHERE_RADIUS * 1.02
                );
                this.mansionLabelData.push({
                    ...mansion,
                    x: pos.x,
                    y: pos.y,
                    z: pos.z
                });
            }
        }

        for (const enclosure of this.threeEnclosures) {
            if (enclosure.position) {
                const pos = equatorialToXYZ(
                    hoursToRad(enclosure.position.ra),
                    degToRad(enclosure.position.dec),
                    CELESTIAL_SPHERE_RADIUS * 1.02
                );
                this.enclosureLabelData.push({
                    ...enclosure,
                    x: pos.x,
                    y: pos.y,
                    z: pos.z
                });
            }
        }
    }

    _buildReferenceLines() {
        const equatorPositions = [];
        const equatorColors = [];
        const segments = 128;

        for (let i = 0; i <= segments; i++) {
            const angle = (i / segments) * Math.PI * 2;
            const x = CELESTIAL_SPHERE_RADIUS * Math.cos(angle);
            const z = CELESTIAL_SPHERE_RADIUS * Math.sin(angle);
            equatorPositions.push(x, 0, z);
            equatorColors.push(0.9, 0.5, 0.3);
        }

        this.equatorLine = {
            positions: equatorPositions,
            colors: equatorColors,
            name: '天赤道'
        };

        const eclipticPositions = [];
        const eclipticColors = [];
        const cosObl = Math.cos(ECLIPTIC_OBLIQUITY);
        const sinObl = Math.sin(ECLIPTIC_OBLIQUITY);

        for (let i = 0; i <= segments; i++) {
            const angle = (i / segments) * Math.PI * 2;
            const x = CELESTIAL_SPHERE_RADIUS * Math.cos(angle);
            const y = CELESTIAL_SPHERE_RADIUS * Math.sin(angle) * sinObl;
            const z = CELESTIAL_SPHERE_RADIUS * Math.sin(angle) * cosObl;
            eclipticPositions.push(x, y, z);
            eclipticColors.push(0.9, 0.9, 0.3);
        }

        this.eclipticLine = {
            positions: eclipticPositions,
            colors: eclipticColors,
            name: '黄道'
        };

        const galacticPositions = [];
        const galacticColors = [];
        const galCenterRA = hoursToRad(17.75);
        const galCenterDec = degToRad(-28.94);
        const galPoleRA = hoursToRad(12.8);
        const galPoleDec = degToRad(27.1);

        const galAxisX = Math.cos(galPoleDec) * Math.cos(galPoleRA);
        const galAxisY = Math.sin(galPoleDec);
        const galAxisZ = Math.cos(galPoleDec) * Math.sin(galPoleRA);

        const perpX = Math.cos(galCenterDec) * Math.cos(galCenterRA);
        const perpY = Math.sin(galCenterDec);
        const perpZ = Math.cos(galCenterDec) * Math.sin(galCenterRA);

        for (let i = 0; i <= segments; i++) {
            const angle = (i / segments) * Math.PI * 2;
            const cosA = Math.cos(angle);
            const sinA = Math.sin(angle);

            const x = (perpX * cosA + (galAxisY * perpZ - galAxisZ * perpY) * sinA + galAxisX * (galAxisX * perpX + galAxisY * perpY + galAxisZ * perpZ) * (1 - cosA)) * CELESTIAL_SPHERE_RADIUS;
            const y = (perpY * cosA + (galAxisZ * perpX - galAxisX * perpZ) * sinA + galAxisY * (galAxisX * perpX + galAxisY * perpY + galAxisZ * perpZ) * (1 - cosA)) * CELESTIAL_SPHERE_RADIUS;
            const z = (perpZ * cosA + (galAxisX * perpY - galAxisY * perpX) * sinA + galAxisZ * (galAxisX * perpX + galAxisY * perpY + galAxisZ * perpZ) * (1 - cosA)) * CELESTIAL_SPHERE_RADIUS;

            galacticPositions.push(x, y, z);
            galacticColors.push(0.6, 0.4, 0.8);
        }

        this.galacticLine = {
            positions: galacticPositions,
            colors: galacticColors,
            name: '银道'
        };
    }

    getStarById(id) {
        return this.starMap.get(id);
    }

    findNearestStar(x, y, z, maxDist = 0.1) {
        let nearest = null;
        let nearestDist = maxDist;

        for (const star of this.stars) {
            const dx = star.x - x;
            const dy = star.y - y;
            const dz = star.z - z;
            const dist = Math.sqrt(dx * dx + dy * dy + dz * dz);

            if (dist < nearestDist) {
                nearestDist = dist;
                nearest = star;
            }
        }

        return nearest;
    }

    findAsterismByName(name) {
        return this.allAsterisms.find(a => a.name === name);
    }

    getStarsByMagnitude(minMag, maxMag) {
        return this.stars.filter(s => s.mag >= minMag && s.mag <= maxMag);
    }

    getStarsByAsterism(asterismId) {
        const asterism = this.allAsterisms.find(a => a.id === asterismId);
        if (!asterism || !asterism.stars) return [];

        return asterism.stars.map(s => this.starMap.get(s.starId)).filter(Boolean);
    }
}

export default AsterismData;
