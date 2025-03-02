import { Button } from "@/components/ui/button";
import { Trophy, Trash2 } from "lucide-react";
import { useState } from "react";
import { MilestoneCelebration } from "./milestone-celebration";
import { MilestoneType, useCollectionMilestones } from "@/hooks/use-collection-milestones";
import { useToast } from "@/hooks/use-toast";

interface TriggerMilestoneButtonProps {
  demoOnly?: boolean;
  className?: string;
}

// Sample milestones for demonstration
const DEMO_MILESTONES: MilestoneType[] = [
  {
    id: 'collection_size_10',
    type: 'collection_size',
    value: 10,
    threshold: 10,
    icon: 'trophy',
    title: 'Collector Apprentice',
    description: 'You\'ve added 10 sets to your collection! Your LEGO journey is just beginning!'
  },
  {
    id: 'collection_value_1000',
    type: 'value',
    value: '$1,000',
    threshold: 1000,
    icon: 'trending',
    title: 'Growing Investment',
    description: 'Your collection has reached $1,000 in value!'
  },
  {
    id: 'roi_25',
    type: 'roi',
    value: '25%',
    threshold: 25,
    icon: 'zap',
    title: 'Smart Investor',
    description: 'Your collection has grown 25% in value since purchase!'
  },
  {
    id: 'theme_complete_star_wars',
    type: 'theme_complete',
    value: 'Star Wars',
    threshold: 'Any',
    icon: 'star',
    title: 'Star Wars Theme Collector',
    description: 'You\'ve completed the Star Wars theme collection!'
  },
  {
    id: 'rare_set_5',
    type: 'rarity',
    value: '5 Rare Sets',
    threshold: 5,
    icon: 'award',
    title: 'Rare Collector',
    description: 'You own 5 retired or rare LEGO sets!'
  }
];

export function TriggerMilestoneButton({ demoOnly = true, className = "" }: TriggerMilestoneButtonProps) {
  const { toast } = useToast();
  const { resetMilestones } = useCollectionMilestones([]);
  const [showMilestone, setShowMilestone] = useState(false);
  const [currentMilestone, setCurrentMilestone] = useState<MilestoneType | null>(null);

  const triggerRandomMilestone = () => {
    // Pick a random milestone from the demo list
    const randomIndex = Math.floor(Math.random() * DEMO_MILESTONES.length);
    setCurrentMilestone(DEMO_MILESTONES[randomIndex]);
    setShowMilestone(true);
  };

  const handleResetMilestones = () => {
    resetMilestones();
    toast({
      title: "Milestones Reset",
      description: "All milestone progress has been reset for testing purposes.",
      variant: "default"
    });
  };

  return (
    <div className="flex items-center gap-1">
      <Button
        onClick={triggerRandomMilestone}
        variant="outline"
        size="sm"
        className={`flex items-center gap-1 text-amber-600 border-amber-200 hover:bg-amber-50 ${className}`}
      >
        <Trophy className="h-4 w-4" />
        <span className="text-xs">{demoOnly ? "Demo Milestone" : "Trigger Milestone"}</span>
      </Button>

      <Button
        onClick={handleResetMilestones}
        variant="outline"
        size="sm"
        className="text-red-600 border-red-200 hover:bg-red-50"
        title="Reset milestone progress"
      >
        <Trash2 className="h-4 w-4" />
      </Button>

      {showMilestone && currentMilestone && (
        <MilestoneCelebration
          milestone={currentMilestone}
          onClose={() => setShowMilestone(false)}
        />
      )}
    </div>
  );
}