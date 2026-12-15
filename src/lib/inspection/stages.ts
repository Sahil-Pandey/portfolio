export const pipelineStages = ['Raw', 'Denoise', 'Edge detect', 'Defect scan'] as const;

export const diveStops = [
  { name: 'Wafer', readout: '300 mm wafer · thin-film surface', position: 0.03 },
  { name: 'Die', readout: 'One die lifts out · floorplan', position: 0.17 },
  { name: 'Bench', readout: 'Landing on the image-processing block', position: 0.40 },
] as const;

export const cameraViews = [
  { name: 'Top', pattern: 'bars' },
  { name: '45° left', pattern: 'grid' },
  { name: '45° right', pattern: 'luma' },
  { name: 'Low grazing', pattern: 'target' },
] as const;
