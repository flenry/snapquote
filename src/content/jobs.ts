/**
 * Common domestic jobs offered by the tradesperson: price range, call-out fee, and photo prompts.
 * Prices are whole cents in USD. Each booking stores a copy of the job name, range and fee at the time
 * it was booked, so updating prices here never changes an existing booking.
 */
export interface PhotoPrompt {
  id: string;
  label: string;
  guidance: string;
  required: boolean;
}

export interface Job {
  id: string;
  name: string;
  summary: string;
  duration: string;
  priceMin: number;
  priceMax: number;
  calloutFee: number;
  featured?: boolean;
  badge?: string;
  photoPrompts: readonly PhotoPrompt[];
}

export const store = {
  currency: 'USD',
  locale: 'en-US',
  jobs: [
    {
      id: 'outlet-or-switch',
      name: 'Outlet or switch repair',
      summary: 'Replace a loose, warm, or dead wall outlet, GFCI, or light switch.',
      duration: '45–90 min',
      priceMin: 12000,
      priceMax: 22000,
      calloutFee: 6500,
      photoPrompts: [
        {
          id: 'outlet-plate',
          label: 'Photo of the outlet or switch',
          guidance: 'Step back a foot so the faceplate and the wall around it are clear.',
          required: true,
        },
        {
          id: 'breaker-panel',
          label: 'Photo of your fuse box, door open',
          guidance: 'Optional: open the panel door if a breaker has tripped.',
          required: false,
        },
      ],
    },
    {
      id: 'ceiling-fan-or-light',
      name: 'Ceiling fan or light fixture',
      summary: 'Swap an existing ceiling light, chandelier, or fan on a standard ceiling.',
      duration: '1–2 hours',
      priceMin: 16000,
      priceMax: 32000,
      calloutFee: 7500,
      featured: true,
      badge: 'Most booked',
      photoPrompts: [
        {
          id: 'ceiling-spot',
          label: 'Photo of the ceiling mounting spot',
          guidance: 'Show the existing fixture or electrical box and how high the ceiling is.',
          required: true,
        },
        {
          id: 'new-fixture',
          label: 'Photo of the new fixture or box label',
          guidance: 'Show the new fixture or its box so the right bracket and screws come along.',
          required: true,
        },
      ],
    },
    {
      id: 'breaker-or-panel-check',
      name: 'Tripping breaker check',
      summary: 'Trace a circuit that keeps tripping and test the breaker and load.',
      duration: '1–2 hours',
      priceMin: 15000,
      priceMax: 35000,
      calloutFee: 8500,
      photoPrompts: [
        {
          id: 'fuse-box',
          label: 'Photo of your fuse box, door open',
          guidance: 'Open the panel door and hold the camera straight so the breaker labels are readable.',
          required: true,
        },
        {
          id: 'affected-area',
          label: 'Photo of the room or appliance that tripped',
          guidance: 'Optional: show what was plugged in or running when the power cut out.',
          required: false,
        },
      ],
    },
    {
      id: 'faucet-or-leak-fix',
      name: 'Leaky faucet or under-sink repair',
      summary: 'Fix a dripping kitchen or bath tap, replace a cartridge, or seal an under-sink trap.',
      duration: '1–2 hours',
      priceMin: 13000,
      priceMax: 26000,
      calloutFee: 6500,
      photoPrompts: [
        {
          id: 'faucet-top',
          label: 'Photo of the faucet and sink top',
          guidance: 'Show the tap handles, spout, and how many holes are in the counter.',
          required: true,
        },
        {
          id: 'under-sink',
          label: 'Photo of the pipes under the sink',
          guidance: 'Clear the cabinet and take one well-lit shot of the pipes and shut-off valves.',
          required: true,
        },
        {
          id: 'drip-spot',
          label: 'Close-up of where water is leaking',
          guidance: 'Optional: show any damp spot, mineral build-up, or cracked washer.',
          required: false,
        },
      ],
    },
    {
      id: 'tv-or-shelf-mount',
      name: 'TV or heavy shelf mounting',
      summary: 'Mount a TV bracket, floating shelves, or heavy mirror into studs or masonry.',
      duration: '45–90 min',
      priceMin: 14000,
      priceMax: 28000,
      calloutFee: 6500,
      photoPrompts: [
        {
          id: 'wall-view',
          label: 'Photo of the wall where it will hang',
          guidance: 'Step back to show the full wall, the nearest power outlet, and the floor.',
          required: true,
        },
        {
          id: 'mount-hardware',
          label: 'Photo of the mount or shelf hardware',
          guidance: 'Optional: show the bracket kit or shelf brackets if you already have them.',
          required: false,
        },
      ],
    },
  ] as readonly Job[],
};

export function findJob(id: string): Job | undefined {
  return store.jobs.find((job) => job.id === id);
}
