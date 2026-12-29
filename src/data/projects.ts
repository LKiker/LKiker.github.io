// Pictures and videos live in src/scripts/crt/clips.ts, matched by id.
export interface Project {
    id: string;                // slug, used for routing/anchors if needed
    order: number;              // explicit ordering, decoupled from array position
    title: string;
    category: 'web' | 'vr' | 'embedded' | 'other';
    description: string;        // short, shown on the TV and the text pages
    tags: string[];             // e.g. ["Astro", "TypeScript", "GSAP"]
    links: {
        github?: string;
        live?: string;
        embed?: string;         // address to run inside the TV screen. That site must
                                // allow it, see src/scripts/crt/frame.ts
    };
    featured: boolean;
}

export const projects: Project[] = [
    {
        id: 'apsis',
        order: 1,
        title: "Apsis",
        category: 'web',
        description: "Offline-first fitness app for logging lifts, body weight and food. Everything saves on your phone first, then syncs across your devices, and it installs straight from the browser.",
        tags: ["React", "TypeScript", "Vite", "Supabase", "Dexie", "PWA"],
        links: {
            live: 'https://apsis.phosphy.com',
            embed: 'https://apsis.phosphy.com',
        },
        featured: true,
    },

    {
        id: 'play-physical',
        order: 2,
        title: "Play Physical",
        category: 'web',
        description: "A guide to buying physical games smart: which version to get, what order to play a series in, what is really on the disc or cartridge, and daily deals.",
        tags: ["Astro", "TypeScript", "Cloudflare Workers", "D1 database"],
        links: {
            live: 'https://playphysical.com',
            embed: 'https://playphysical.com',
        },
        featured: true,
    },

    {
        id: 'molecular-lens-ar',
        order: 3,
        title: "Molecular Lens AR",
        category: 'vr',
        description: "Mixed-reality educational tool built for the Meta Quest 3. It places a 3D protein model into the users physical environment and enables interactive learning through direct manipulation, click-into-model exploration, and a built-in multiple-choice quiz.",
        tags: ["Unity", "C#", "Meta Quest 3", "Mixed Reality"],
        links: {
            github: 'https://github.com/LKiker/MolecularLensAR',
        },
        featured: true,
    },

    {
        id: 'ripple-simulation',
        order: 4,
        title: "Ripple Simulation",
        category: 'web',
        description: "Interactive 2D and 3D water ripple simulation built from scratch using WebGL. It visualizes real-time wave propagation on a heightmap and allows users to inject energy through mouse interaction, demonstrating core physics and real-time graphics concepts.",
        tags: ["WebGL", "GLSL", "JavaScript"],
        links: {
            github: 'https://github.com/LKiker/ripple-simulation',
            live: '/ripple/',
        },
        featured: true,
    },
    
    {
        id: 'unity-urp-shader-showcase',
        order: 5,
        title: "Unity URP Shader Showcase",
        category: 'other',
        description: "Stylized shaders (Toon, Water) rendered on a custom robot model using Unity URP.",
        tags: ["Unity", "URP", "Shader Graph", "C#"],
        links: {
            github: 'https://github.com/LKiker/unity-shader-showcase',
        },
        featured: true,
    },

    {
        id: 'aquarium filtration system',
        order: 6,
        title: "Aquarium Filtration System",
        category: 'other',
        description: "75 gallon aquarium stand and sump designed for handling the flow and filtration of African Cichlids.",
        tags: ["Woodworking", "Plumbing Design", "Aquascaping", "Fish-keeping"],
        links: {
            github: 'https://github.com/LKiker',
        },
        featured: true,
    },

    {
        id: 'Portfolio site',
        order: 7,
        title: "Portfolio Website",
        category: 'other',
        description: "This site: a CRT television you can click through, built in Astro. The curved glass, scanlines and phosphor glow are custom WebGL shaders.",
        tags: ["Astro", "TypeScript", "WebGL", "GLSL"],
        links: {
            github: 'https://github.com/LKiker/Lkiker.github.io',
        },
        featured: true,
    },
];