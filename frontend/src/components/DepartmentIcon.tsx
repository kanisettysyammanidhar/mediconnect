import {
  Activity,
  Baby,
  Bone,
  Brain,
  BrainCircuit,
  Ear,
  Eye,
  HeartHandshake,
  HeartPulse,
  Smile,
  Sparkles,
  Stethoscope,
  Wind,
} from "lucide-react";

const ICON_MAP: Record<string, React.ComponentType<{ className?: string }>> = {
  HeartPulse,
  Sparkles,
  Brain,
  Bone,
  Smile,
  Eye,
  Ear,
  Activity,
  Baby,
  Stethoscope,
  HeartHandshake,
  BrainCircuit,
  Wind,
};

export function DepartmentIcon({
  name,
  className = "h-6 w-6",
}: {
  name?: string;
  className?: string;
}) {
  const Icon = (name && ICON_MAP[name]) || Stethoscope;
  return <Icon className={className} />;
}
