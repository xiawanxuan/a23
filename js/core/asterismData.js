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
        const segments = 256;
        const lineRadius = CELESTIAL_SPHERE_RADIUS * 1.01;

        const equatorData = this._createEquatorLine(lineRadius, segments);
        this.equatorLine = {
            positions: equatorData.positions,
            colors: equatorData.colors,
            name: '天赤道'
        };

        const eclipticData = this._createEclipticLine(lineRadius, segments);
        this.eclipticLine = {
            positions: eclipticData.positions,
            colors: eclipticData.colors,
            name: '黄道'
        };

        const galacticData = this._createGalacticLine(lineRadius, segments);
        this.galacticLine = {
            positions: galacticData.positions,
            colors: galacticData.colors,
            name: '银道'
        };

        this.equatorDegreeMarks = this._createEquatorDegreeMarks(lineRadius * 1.01, lineRadius * 1.03);
        this.eclipticMarkers = this._createEclipticMarkers(lineRadius * 1.04);
        this.celestialPoles = this._createCelestialPoles(lineRadius * 1.05);
    }

    _createEquatorLine(radius, segments) {
        const positions = [];
        const colors = [];

        for (let i = 0; i <= segments; i++) {
            const angle = (i / segments) * Math.PI * 2;
            const x = radius * Math.cos(angle);
            const z = radius * Math.sin(angle);
            positions.push(x, 0, z);

            const isQuarter = i % (segments / 4) === 0;
            if (isQuarter) {
                colors.push(1.0, 0.7, 0.4);
            } else {
                colors.push(0.9, 0.55, 0.35);
            }
        }

        return { positions, colors };
    }

    _createEclipticLine(radius, segments) {
        const positions = [];
        const colors = [];
        const cosObl = Math.cos(ECLIPTIC_OBLIQUITY);
        const sinObl = Math.sin(ECLIPTIC_OBLIQUITY);

        const solarTerms = [0, 1/24, 2/24, 3/24, 4/24, 5/24, 6/24, 7/24,
                           8/24, 9/24, 10/24, 11/24, 12/24, 13/24, 14/24, 15/24,
                           16/24, 17/24, 18/24, 19/24, 20/24, 21/24, 22/24, 23/24];

        for (let i = 0; i <= segments; i++) {
            const angle = (i / segments) * Math.PI * 2;
            const x = radius * Math.cos(angle);
            const y = radius * Math.sin(angle) * sinObl;
            const z = radius * Math.sin(angle) * cosObl;
            positions.push(x, y, z);

            const t = i / segments;
            const isSolsticeEquinox = Math.abs(t - 0) < 0.001 || Math.abs(t - 0.25) < 0.001 ||
                                     Math.abs(t - 0.5) < 0.001 || Math.abs(t - 0.75) < 0.001;

            if (isSolsticeEquinox) {
                colors.push(1.0, 1.0, 0.5);
            } else {
                colors.push(0.95, 0.85, 0.4);
            }
        }

        return { positions, colors };
    }

    _createGalacticLine(radius, segments) {
        const positions = [];
        const colors = [];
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

            const x = (perpX * cosA + (galAxisY * perpZ - galAxisZ * perpY) * sinA + galAxisX * (galAxisX * perpX + galAxisY * perpY + galAxisZ * perpZ) * (1 - cosA)) * radius;
            const y = (perpY * cosA + (galAxisZ * perpX - galAxisX * perpZ) * sinA + galAxisY * (galAxisX * perpX + galAxisY * perpY + galAxisZ * perpZ) * (1 - cosA)) * radius;
            const z = (perpZ * cosA + (galAxisX * perpY - galAxisY * perpX) * sinA + galAxisZ * (galAxisX * perpX + galAxisY * perpY + galAxisZ * perpZ) * (1 - cosA)) * radius;

            positions.push(x, y, z);
            colors.push(0.65, 0.45, 0.85);
        }

        return { positions, colors };
    }

    _createEquatorDegreeMarks(innerRadius, outerRadius) {
        const positions = [];
        const colors = [];

        for (let deg = 0; deg < 360; deg += 1) {
            const angle = deg * Math.PI / 180;
            const isMajor = deg % 30 === 0;
            const isMedium = deg % 10 === 0;

            const innerR = isMajor ? innerRadius * 0.92 : isMedium ? innerRadius * 0.95 : innerRadius * 0.98;
            const outerR = outerRadius;

            const x1 = innerR * Math.cos(angle);
            const z1 = innerR * Math.sin(angle);
            const x2 = outerR * Math.cos(angle);
            const z2 = outerR * Math.sin(angle);

            positions.push(x1, 0, z1, x2, 0, z2);

            const color = isMajor ? [1.0, 0.7, 0.4] : [0.7, 0.5, 0.35];
            colors.push(...color, ...color);
        }

        return { positions, colors };
    }

    _createEclipticMarkers(radius) {
        const markers = [];
        const cosObl = Math.cos(ECLIPTIC_OBLIQUITY);
        const sinObl = Math.sin(ECLIPTIC_OBLIQUITY);

        const markerPositions = [
            { angle: 0, name: '春分点', color: [0.3, 1.0, 0.5] },
            { angle: Math.PI / 2, name: '夏至点', color: [1.0, 0.4, 0.3] },
            { angle: Math.PI, name: '秋分点', color: [0.5, 0.7, 1.0] },
            { angle: Math.PI * 1.5, name: '冬至点', color: [0.7, 0.5, 1.0] }
        ];

        for (const marker of markerPositions) {
            const x = radius * Math.cos(marker.angle);
            const y = radius * Math.sin(marker.angle) * sinObl;
            const z = radius * Math.sin(marker.angle) * cosObl;

            markers.push({
                x, y, z,
                name: marker.name,
                color: marker.color
            });
        }

        return markers;
    }

    _createCelestialPoles(radius) {
        return {
            north: { x: 0, y: radius, z: 0, name: '北天极', color: [1.0, 0.85, 0.4] },
            south: { x: 0, y: -radius, z: 0, name: '南天极', color: [0.5, 0.7, 1.0] }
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
