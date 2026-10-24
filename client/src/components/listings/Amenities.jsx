import {
  Wifi,
  CookingPot,
  Snowflake,
  Heater,
  WashingMachine,
  Waves,
  Fence,
  Trees,
  CarFront,
  AlarmSmoke,
  Siren,
  FireExtinguisher,
  Cross,
} from 'lucide-react';

const amenities = {
  wifi: ['Wi-Fi', Wifi],
  kitchen: ['Kitchen', CookingPot],
  air_conditioning: ['Air conditioning', Snowflake],
  heating: ['Heating', Heater],
  washer: ['Washing machine', WashingMachine],
  pool: ['Pool', Waves],
  balcony: ['Balcony', Fence],
  garden: ['Garden', Trees],
  parking: ['Free parking', CarFront],
  smoke_alarm: ['Smoke alarm', AlarmSmoke],
  carbon_monoxide_alarm: ['Carbon monoxide alarm', Siren],
  fire_extinguisher: ['Fire extinguisher', FireExtinguisher],
  first_aid_kit: ['First aid kit', Cross],
};

export function Amenities({ items }) {
  return (
    <ul className="amenity-list">
      {items.map((key) => {
        const [label, Icon] = amenities[key];
        return (
          <li key={key}>
            <Icon size={22} aria-hidden="true" />
            <span>{label}</span>
          </li>
        );
      })}
    </ul>
  );
}
