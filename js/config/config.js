const config = {
    observer: {
        latitude: 39.9042,
        longitude: 116.4074,
        altitude: 50
    },

    view: {
        initialFov: 60,
        minFov: 5,
        maxFov: 180,
        defaultAz: 180,
        defaultAlt: 45
    },

    rendering: {
        starLayers: [
            { magLimit: 6.5, pointSize: 1.0, colorMultiplier: 0.8 },
            { magLimit: 5.0, pointSize: 1.5, colorMultiplier: 1.0 },
            { magLimit: 3.5, pointSize: 2.0, colorMultiplier: 1.2 },
            { magLimit: 2.0, pointSize: 3.0, colorMultiplier: 1.5 },
            { magLimit: 0.0, pointSize: 5.0, colorMultiplier: 2.0 }
        ],
        minMagnitude: -2,
        maxMagnitude: 6.5,
        basePointSize: 2.0,
        pointSizeScale: 1.5,
        backgroundColor: [0.0, 0.0, 0.02, 1.0],
        atmosphereColor: [0.1, 0.15, 0.3, 0.3],
        enableHalo: true,
        haloIntensity: 0.5
    },

    constellations: {
        showLines: true,
        showBoundaries: false,
        lineColor: [0.3, 0.5, 0.8, 0.6],
        lineWidth: 1.0,
        boundaryColor: [0.4, 0.4, 0.6, 0.3],
        boundaryWidth: 1.0,
        labelColor: [0.8, 0.9, 1.0, 0.9],
        labelFontSize: 12
    },

    planets: {
        enabled: true,
        pointSizeScale: 2.0,
        showOrbits: false,
        orbitColor: [0.5, 0.5, 0.5, 0.3]
    },

    deepSky: {
        enabled: true,
        magLimit: 12,
        pointSizeScale: 1.0
    },

    labels: {
        enabled: false,
        starLabelMagLimit: 4.5,
        fontSize: 12,
        fontColor: [1.0, 1.0, 1.0, 0.8],
        offsetX: 6,
        offsetY: -6
    },

    interaction: {
        zoomSensitivity: 0.1,
        dragSensitivity: 0.5,
        trackSmoothness: 0.1,
        selectionRadius: 15
    },

    time: {
        realTime: true,
        timeScale: 1.0,
        dateTime: null
    },

    dataSources: {
        stars: 'data/stars.json',
        constellations: 'data/constellations.json',
        planets: 'data/planets.json',
        deepSky: 'data/deepsky.json'
    }
};

export default config;
