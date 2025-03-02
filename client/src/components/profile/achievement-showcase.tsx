import { AchievementBadge } from "./achievement-badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { MilestoneType, useCollectionMilestones, ALL_MILESTONES } from "@/hooks/use-collection-milestones";
import { CollectionItemWithDetails } from "@shared/schema";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

interface AchievementShowcaseProps {
  collection: CollectionItemWithDetails[];
  className?: string;
}



export function AchievementShowcase({ collection, className }: AchievementShowcaseProps) {
  const { achievedMilestones, milestonesWithProgress } = useCollectionMilestones(collection);
  
  // Filter badges by category
  const collectionBadges = ALL_MILESTONES.filter(m => m.type === 'collection_size');
  const valueBadges = ALL_MILESTONES.filter(m => m.type === 'value');
  const roiBadges = ALL_MILESTONES.filter(m => m.type === 'roi');
  const rarityBadges = ALL_MILESTONES.filter(m => m.type === 'rarity');
  const themeBadges = ALL_MILESTONES.filter(m => m.type === 'theme_complete');
  
  // Function to find progress data for a milestone
  const getMilestoneProgress = (id: string) => {
    const milestone = milestonesWithProgress?.find(m => m.id === id);
    if (!milestone) return { progress: 0, nearCompletion: false };
    return { 
      progress: milestone.progress || 0, 
      nearCompletion: milestone.nearCompletion || false
    };
  };
  
  return (
    <Card className={className}>
      <CardHeader>
        <CardTitle className="text-xl flex items-center gap-2">
          <span>Achievement Showcase</span>
          <span className="text-sm text-muted-foreground font-normal">
            ({achievedMilestones.length} / {ALL_MILESTONES.length} unlocked)
          </span>
        </CardTitle>
        <CardDescription>
          Your LEGO collecting journey, one milestone at a time
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Tabs defaultValue="all">
          <TabsList className="mb-4">
            <TabsTrigger value="all">All</TabsTrigger>
            <TabsTrigger value="collection">Collection</TabsTrigger>
            <TabsTrigger value="value">Value</TabsTrigger>
            <TabsTrigger value="roi">ROI</TabsTrigger>
            <TabsTrigger value="rarity">Rarity</TabsTrigger>
            <TabsTrigger value="themes">Themes</TabsTrigger>
          </TabsList>
          
          <TabsContent value="all">
            <div className="grid grid-cols-4 sm:grid-cols-5 md:grid-cols-6 lg:grid-cols-8 gap-2">
              {ALL_MILESTONES.map(milestone => {
                const { progress, nearCompletion } = getMilestoneProgress(milestone.id);
                return (
                  <AchievementBadge
                    key={milestone.id}
                    id={milestone.id}
                    type={milestone.type}
                    title={milestone.title}
                    description={milestone.description}
                    value={milestone.value}
                    unlocked={achievedMilestones.includes(milestone.id)}
                    progress={progress}
                    nearCompletion={nearCompletion}
                  />
                );
              })}
            </div>
          </TabsContent>
          
          <TabsContent value="collection">
            <div className="grid grid-cols-4 sm:grid-cols-5 gap-2">
              {collectionBadges.map(milestone => {
                const { progress, nearCompletion } = getMilestoneProgress(milestone.id);
                return (
                  <AchievementBadge
                    key={milestone.id}
                    id={milestone.id}
                    type={milestone.type}
                    title={milestone.title}
                    description={milestone.description}
                    value={milestone.value}
                    unlocked={achievedMilestones.includes(milestone.id)}
                    progress={progress}
                    nearCompletion={nearCompletion}
                  />
                );
              })}
            </div>
          </TabsContent>
          
          <TabsContent value="value">
            <div className="grid grid-cols-4 sm:grid-cols-5 gap-2">
              {valueBadges.map(milestone => {
                const { progress, nearCompletion } = getMilestoneProgress(milestone.id);
                return (
                  <AchievementBadge
                    key={milestone.id}
                    id={milestone.id}
                    type={milestone.type}
                    title={milestone.title}
                    description={milestone.description}
                    value={milestone.value}
                    unlocked={achievedMilestones.includes(milestone.id)}
                    progress={progress}
                    nearCompletion={nearCompletion}
                  />
                );
              })}
            </div>
          </TabsContent>
          
          <TabsContent value="roi">
            <div className="grid grid-cols-4 sm:grid-cols-5 gap-2">
              {roiBadges.map(milestone => {
                const { progress, nearCompletion } = getMilestoneProgress(milestone.id);
                return (
                  <AchievementBadge
                    key={milestone.id}
                    id={milestone.id}
                    type={milestone.type}
                    title={milestone.title}
                    description={milestone.description}
                    value={milestone.value}
                    unlocked={achievedMilestones.includes(milestone.id)}
                    progress={progress}
                    nearCompletion={nearCompletion}
                  />
                );
              })}
            </div>
          </TabsContent>
          
          <TabsContent value="rarity">
            <div className="grid grid-cols-4 sm:grid-cols-5 gap-2">
              {rarityBadges.map(milestone => {
                const { progress, nearCompletion } = getMilestoneProgress(milestone.id);
                return (
                  <AchievementBadge
                    key={milestone.id}
                    id={milestone.id}
                    type={milestone.type}
                    title={milestone.title}
                    description={milestone.description}
                    value={milestone.value}
                    unlocked={achievedMilestones.includes(milestone.id)}
                    progress={progress}
                    nearCompletion={nearCompletion}
                  />
                );
              })}
            </div>
          </TabsContent>
          
          <TabsContent value="themes">
            <div className="grid grid-cols-4 sm:grid-cols-5 gap-2">
              {themeBadges.map(milestone => {
                const { progress, nearCompletion } = getMilestoneProgress(milestone.id);
                return (
                  <AchievementBadge
                    key={milestone.id}
                    id={milestone.id}
                    type={milestone.type}
                    title={milestone.title}
                    description={milestone.description}
                    value={milestone.value}
                    unlocked={achievedMilestones.includes(milestone.id)}
                    progress={progress}
                    nearCompletion={nearCompletion}
                  />
                );
              })}
            </div>
          </TabsContent>
        </Tabs>
      </CardContent>
    </Card>
  );
}