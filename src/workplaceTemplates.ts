import type { Area, Factory, FactoryTerminology, IssueType } from './constants';

/**
 * Workplace templates for setup and the manager registry.
 *
 * A template sets the four hierarchy labels, a seeded example hierarchy and a
 * matching set of issue types. Applying one replaces the current hierarchy;
 * reports already stored keep the ids they were written with.
 */

export interface TemplateArea {
  name: string;
  machines: { name: string; parts?: string[] }[];
}

export interface WorkplaceTemplate {
  id: string;
  label: string;
  summary: string;
  terminology: FactoryTerminology;
  issueTypes: IssueType[];
  factory: Factory;
}

interface TemplateSpec {
  id: string;
  label: string;
  summary: string;
  siteName: string;
  terminology: Required<FactoryTerminology>;
  issueTypes: IssueType[];
  areas: TemplateArea[];
}

function issueTypesFor(words: [string, string, string]): IssueType[] {
  return [
    { id: 'mechanical', name: words[0] },
    { id: 'electrical', name: words[1] },
    { id: 'software', name: words[2] },
    { id: 'safety', name: 'Safety Concern' },
    { id: 'other', name: 'Other Bottleneck' },
  ];
}

function makeTemplate(spec: TemplateSpec): WorkplaceTemplate {
  const areas: Area[] = spec.areas.map((area, ai) => {
    const areaNum = (ai + 1) * 100;
    return {
      id: `A-${areaNum}`,
      name: area.name,
      machines: area.machines.map((machine, mi) => {
        const machineNum = areaNum + mi + 1;
        return {
          id: `M-${machineNum}`,
          name: machine.name,
          parts: (machine.parts || []).map((part, pi) => ({
            id: `P-${machineNum}-${pi + 1}`,
            name: part,
          })),
        };
      }),
    };
  });
  return {
    id: spec.id,
    label: spec.label,
    summary: spec.summary,
    terminology: spec.terminology,
    issueTypes: spec.issueTypes,
    factory: {
      id: 'F-01',
      name: spec.siteName,
      terminology: spec.terminology,
      issueTypes: spec.issueTypes,
      areas,
    },
  };
}

const SPECS: TemplateSpec[] = [
  {
    id: 'manufacturing',
    label: 'Manufacturing workshop',
    summary: 'Fabrication and assembly, from goods in to dispatch.',
    siteName: 'Meridian Precision Works',
    terminology: { factory: 'Factory', area: 'Area', machine: 'Machine', part: 'Part' },
    issueTypes: issueTypesFor(['Mechanical Failure', 'Electrical Issue', 'Software Glitch']),
    areas: [
      { name: 'Goods In', machines: [
        { name: 'Loading Dock Roller Door', parts: ['Door Motor', 'Safety Sensor'] },
        { name: 'Goods-In Inspection Bench' },
      ] },
      { name: 'Raw Material Store', machines: [
        { name: 'Infeed Conveyor', parts: ['Drive Motor', 'Belt'] },
        { name: 'Stock Lifter', parts: ['Hydraulic Ram', 'Safety Valve'] },
      ] },
      { name: 'Processing', machines: [
        { name: 'Conveyor A', parts: ['Motor', 'Belt', 'Drive Sprocket'] },
        { name: 'CNC Mill', parts: ['Spindle', 'Coolant Pump'] },
        { name: 'Hydraulic Press', parts: ['Pump', 'Valve'] },
        { name: 'Bandsaw', parts: ['Blade', 'Guard Switch'] },
      ] },
      { name: 'Assembly', machines: [
        { name: 'Assembly Bench 1', parts: ['Pneumatic Driver'] },
        { name: 'Assembly Bench 2' },
        { name: 'Spot Welder', parts: ['Electrode Tips', 'Coolant Line'] },
      ] },
      { name: 'Packaging & Labeling', machines: [
        { name: 'Packaging Machine', parts: ['Sealer', 'Film Roll'] },
        { name: 'Labeling Machine', parts: ['Print Head', 'Label Roller'] },
        { name: 'Pallet Wrapper', parts: ['Turntable Motor'] },
      ] },
      { name: 'Dispatch', machines: [
        { name: 'Dispatch Roller Door', parts: ['Door Motor'] },
        { name: 'Outfeed Conveyor', parts: ['Drive Motor', 'Belt'] },
      ] },
    ],
  },
  {
    id: 'warehouse',
    label: 'Fulfilment warehouse',
    summary: 'Inbound, storage, picking and outbound flows.',
    siteName: 'Northgate Fulfilment Centre',
    terminology: { factory: 'Warehouse', area: 'Zone', machine: 'Equipment', part: 'Component' },
    issueTypes: issueTypesFor(['Equipment Fault', 'Electrical Issue', 'Scanner or System Issue']),
    areas: [
      { name: 'Receiving', machines: [
        { name: 'Dock Leveller', parts: ['Hydraulic Pump', 'Control Panel'] },
        { name: 'Pallet Scanner', parts: ['Scanner Head', 'Network Switch'] },
        { name: 'Inbound Conveyor', parts: ['Drive Motor', 'Belt'] },
      ] },
      { name: 'Storage', machines: [
        { name: 'Shuttle Robot', parts: ['Drive Unit', 'Battery Pack'] },
        { name: 'Label Printer', parts: ['Print Head', 'Label Roll'] },
      ] },
      { name: 'Picking & Packing', machines: [
        { name: 'Pick Station', parts: ['Barcode Scanner', 'Put-to-Light Module'] },
        { name: 'Carton Sealer', parts: ['Tape Head', 'Belt'] },
        { name: 'Weigh Station', parts: ['Load Cell', 'Display'] },
      ] },
      { name: 'Dispatch', machines: [
        { name: 'Outbound Conveyor', parts: ['Drive Motor', 'Belt'] },
        { name: 'Diverter', parts: ['Pusher', 'Photo Sensor'] },
        { name: 'Dock Loader' },
      ] },
    ],
  },
  {
    id: 'hospital',
    label: 'Hospital ward',
    summary: 'Clinical devices on wards, imaging and labs.',
    siteName: 'St. Marien Klinikum',
    terminology: { factory: 'Hospital', area: 'Ward', machine: 'Device', part: 'Accessory' },
    issueTypes: issueTypesFor(['Device Fault', 'Power Issue', 'Software Issue']),
    areas: [
      { name: 'Emergency Department', machines: [
        { name: 'Triage Workstation', parts: ['Monitor', 'Barcode Scanner'] },
        { name: 'Infusion Pump', parts: ['Casette', 'Battery'] },
        { name: 'Patient Monitor', parts: ['Sensor Cable', 'Battery'] },
      ] },
      { name: 'Imaging', machines: [
        { name: 'CT Scanner', parts: ['X-Ray Tube', 'Cooling Unit'] },
        { name: 'MRI Scanner', parts: ['Helium Compressor', 'Coil'] },
        { name: 'X-Ray Unit', parts: ['Detector', 'Generator'] },
      ] },
      { name: 'Ward', machines: [
        { name: 'Ventilator', parts: ['Flow Sensor', 'Filter'] },
        { name: 'Infusion Pump' },
        { name: 'Patient Monitor' },
      ] },
      { name: 'Laboratory', machines: [
        { name: 'Centrifuge', parts: ['Rotor', 'Lid Sensor'] },
        { name: 'Analyser', parts: ['Sample Probe', 'Reagent Tubing'] },
      ] },
    ],
  },
  {
    id: 'office',
    label: 'Office',
    summary: 'Floors, meeting rooms and the comms room.',
    siteName: 'Kontorhaus Erfurt',
    terminology: { factory: 'Office', area: 'Floor', machine: 'Station', part: 'Networking' },
    issueTypes: issueTypesFor(['Equipment Fault', 'Power Issue', 'Software or Network Issue']),
    areas: [
      { name: 'Ground Floor', machines: [
        { name: 'Reception Workstation', parts: ['Monitor', 'Docking Station'] },
        { name: 'Meeting Room AV', parts: ['Display', 'Microphone Array'] },
        { name: 'Shared Printer', parts: ['Toner', 'Paper Tray'] },
      ] },
      { name: 'Upper Floor', machines: [
        { name: 'Desk Cluster A', parts: ['Power Strip', 'Docking Station'] },
        { name: 'Desk Cluster B', parts: ['Power Strip', 'Docking Station'] },
      ] },
      { name: 'Server Room', machines: [
        { name: 'Network Switch', parts: ['Power Supply', 'SFP Module'] },
        { name: 'UPS', parts: ['Battery String', 'Inverter'] },
        { name: 'Wi-Fi Access Point', parts: ['Power Injector', 'Antenna'] },
      ] },
    ],
  },
  {
    id: 'kitchen',
    label: 'Commercial kitchen',
    summary: 'Prep, hot line and wash areas.',
    siteName: 'Kantine am Anger',
    terminology: { factory: 'Kitchen', area: 'Section', machine: 'Appliance', part: 'Component' },
    issueTypes: issueTypesFor(['Appliance Fault', 'Electrical Issue', 'Control Panel Issue']),
    areas: [
      { name: 'Preparation', machines: [
        { name: 'Prep Table', parts: ['Shelving', 'Casters'] },
        { name: 'Mixer', parts: ['Bowl', 'Dough Hook'] },
        { name: 'Blast Chiller', parts: ['Compressor', 'Door Seal'] },
      ] },
      { name: 'Hot Line', machines: [
        { name: 'Combi Oven', parts: ['Heating Element', 'Door Gasket'] },
        { name: 'Induction Range', parts: ['Coil Module', 'Control Board'] },
        { name: 'Deep Fryer', parts: ['Thermostat', 'Oil Valve'] },
      ] },
      { name: 'Wash Area', machines: [
        { name: 'Dishwasher', parts: ['Spray Arm', 'Rinse Pump'] },
        { name: 'Waste Unit', parts: ['Motor', 'Lid Switch'] },
      ] },
    ],
  },
  {
    id: 'datacentre',
    label: 'Data centre',
    summary: 'Racks, power and cooling across two halls.',
    siteName: 'Rechenzentrum Erfurt Nord',
    terminology: { factory: 'Data Centre', area: 'Hall', machine: 'Rack', part: 'Component' },
    issueTypes: issueTypesFor(['Hardware Fault', 'Power or Cooling Issue', 'Software or Network Issue']),
    areas: [
      { name: 'Hall A', machines: [
        { name: 'Rack Row A1', parts: ['PDU', 'Top of Rack Switch'] },
        { name: 'Rack Row A2', parts: ['PDU', 'In-row Cooling Fan'] },
      ] },
      { name: 'Hall B', machines: [
        { name: 'Rack Row B1', parts: ['PDU', 'Top of Rack Switch'] },
        { name: 'UPS Bank', parts: ['Battery String', 'Rectifier'] },
        { name: 'Generator', parts: ['Fuel Pump', 'Starter Motor'] },
      ] },
      { name: 'Network Core', machines: [
        { name: 'Core Switch', parts: ['Power Supply', 'Line Card'] },
        { name: 'Firewall Pair', parts: ['Power Supply', 'Fan Tray'] },
        { name: 'Storage Array', parts: ['Controller', 'Disk Shelf'] },
      ] },
    ],
  },
  {
    id: 'lab',
    label: 'Laboratory',
    summary: 'Sample preparation, analysis and cold storage.',
    siteName: 'Institut fuer Materialpruefung',
    terminology: { factory: 'Laboratory', area: 'Lab', machine: 'Instrument', part: 'Module' },
    issueTypes: issueTypesFor(['Instrument Fault', 'Power Issue', 'Software or Calibration Issue']),
    areas: [
      { name: 'Sample Prep', machines: [
        { name: 'Precision Balance', parts: ['Draft Shield', 'Load Cell'] },
        { name: 'Centrifuge', parts: ['Rotor', 'Lid Sensor'] },
        { name: 'Drying Oven', parts: ['Heating Module', 'Thermostat'] },
      ] },
      { name: 'Analysis', machines: [
        { name: 'Spectrometer', parts: ['Lamp', 'Detector'] },
        { name: 'Chromatograph', parts: ['Column Oven', 'Autosampler'] },
        { name: 'Microscope', parts: ['Objective Turret', 'Camera'] },
      ] },
      { name: 'Cold Storage', machines: [
        { name: 'Freezer -80', parts: ['Compressor', 'Door Seal'] },
        { name: 'Fridge 4C', parts: ['Thermostat', 'Condenser Fan'] },
        { name: 'Incubator', parts: ['Heating Element', 'CO2 Sensor'] },
      ] },
    ],
  },
  {
    id: 'construction',
    label: 'Construction site',
    summary: 'Groundworks, structure and site services.',
    siteName: 'Baustelle Erfurt Sued',
    terminology: { factory: 'Construction Site', area: 'Zone', machine: 'Plant', part: 'Attachment' },
    issueTypes: issueTypesFor(['Plant Fault', 'Electrical Issue', 'Control or Sensor Issue']),
    areas: [
      { name: 'Groundworks', machines: [
        { name: 'Excavator', parts: ['Hydraulic Pump', 'Bucket Teeth'] },
        { name: 'Compactor', parts: ['Vibration Motor', 'Belt'] },
        { name: 'Site Dumper', parts: ['Gearbox', 'Brake Line'] },
      ] },
      { name: 'Structure', machines: [
        { name: 'Tower Crane', parts: ['Hoist Motor', 'Slewing Ring'] },
        { name: 'Concrete Pump', parts: ['Piston', 'Delivery Hose'] },
        { name: 'Telehandler', parts: ['Boom Ram', 'Forks'] },
      ] },
      { name: 'Site Services', machines: [
        { name: 'Generator', parts: ['Fuel Filter', 'Alternator'] },
        { name: 'Lighting Mast', parts: ['Ballast', 'Lamp Head'] },
        { name: 'Dewatering Pump', parts: ['Impeller', 'Float Switch'] },
      ] },
    ],
  },
  {
    id: 'farm',
    label: 'Farm',
    summary: 'Yard, barns, workshop, stores and fields.',
    siteName: 'Oakfield Farm',
    terminology: { factory: 'Farm', area: 'Area', machine: 'Equipment', part: 'Part' },
    issueTypes: issueTypesFor(['Equipment Fault', 'Electrical Issue', 'Control or Sensor Issue']),
    areas: [
      { name: 'Farmyard', machines: [
        { name: 'Main Tractor', parts: ['Front Loader', 'PTO Shaft'] },
        { name: 'Telehandler', parts: ['Boom Ram', 'Forks'] },
        { name: 'Water Bowser', parts: ['Pump', 'Hose Reel'] },
      ] },
      { name: 'Main Barn', machines: [
        { name: 'Bale Elevator', parts: ['Drive Chain', 'Belt'] },
        { name: 'Feed Mixer Wagon', parts: ['Auger', 'Weigh Sensor'] },
        { name: 'Grain Auger', parts: ['Flighting', 'Drive Belt'] },
      ] },
      { name: 'Workshop', machines: [
        { name: 'Air Compressor', parts: ['Pressure Switch', 'Belt'] },
        { name: 'Bench Grinder', parts: ['Grinding Wheel', 'Guard'] },
        { name: 'Pressure Washer', parts: ['Pump', 'Lance'] },
      ] },
      { name: 'Fuel & Chemical Store', machines: [
        { name: 'Diesel Tank', parts: ['Dispenser Pump', 'Level Gauge'] },
        { name: 'AdBlue Pump', parts: ['Nozzle', 'Hose'] },
        { name: 'Chemical Cabinet', parts: ['Extractor Fan', 'Drip Tray'] },
      ] },
      { name: 'Livestock Shed', machines: [
        { name: 'Ventilation Fan', parts: ['Motor', 'Belt'] },
        { name: 'Slurry Pump', parts: ['Impeller', 'Float Switch'] },
        { name: 'Auto Feeder', parts: ['Auger Motor', 'Control Box'] },
      ] },
      { name: 'Fields', machines: [
        { name: 'Electric Fence Unit', parts: ['Energiser', 'Earth Stake'] },
        { name: 'Water Trough Pump', parts: ['Float Valve', 'Solar Panel'] },
        { name: 'Irrigation Reel', parts: ['Turbine', 'Sprinkler Cart'] },
      ] },
    ],
  },
  {
    id: 'retail',
    label: 'Small shop',
    summary: 'Shop floor sections, shelving and the backroom.',
    siteName: 'Corner Store Erfurt',
    terminology: { factory: 'Shop', area: 'Section', machine: 'Shelf', part: 'Bin' },
    issueTypes: issueTypesFor(['Fixture Fault', 'Electrical Issue', 'Till or Scanner Issue']),
    areas: [
      { name: 'Front of Store', machines: [
        { name: 'Checkout Counter', parts: ['Till', 'Card Reader'] },
        { name: 'Promo Display', parts: ['Shelving', 'Price Rail'] },
        { name: 'Window Fridge', parts: ['Compressor', 'Door Seal'] },
      ] },
      { name: 'Drinks & Dairy', machines: [
        { name: 'Chilled Shelving', parts: ['Shelf 1', 'Shelf 2'] },
        { name: 'Upright Fridge', parts: ['Compressor', 'Thermostat'] },
        { name: 'Milk Cage', parts: ['Wheels', 'Runners'] },
      ] },
      { name: 'Dry Goods', machines: [
        { name: 'Aisle 1 Shelving', parts: ['Shelf A', 'Shelf B'] },
        { name: 'Aisle 2 Shelving', parts: ['Shelf A', 'Shelf B'] },
        { name: 'Pallet Stack', parts: ['Pump Truck'] },
      ] },
      { name: 'Household & Toiletries', machines: [
        { name: 'Aisle 3 Shelving', parts: ['Shelf A', 'Shelf B'] },
        { name: 'Cleaning Cupboard', parts: ['Mop Sink', 'Shelf'] },
      ] },
      { name: 'Backroom', machines: [
        { name: 'Stockroom Shelving', parts: ['Bay 1', 'Bay 2'] },
        { name: 'Chest Freezer', parts: ['Compressor', 'Lid Seal'] },
        { name: 'Roll Cage Bay' },
      ] },
    ],
  },
];

export const WORKPLACE_TEMPLATES: WorkplaceTemplate[] = SPECS.map(makeTemplate);

export function templateByIndex(index: number): WorkplaceTemplate | undefined {
  return WORKPLACE_TEMPLATES[index];
}
