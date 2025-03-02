import { AchievementBadge } from "./achievement-badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { MilestoneType, useCollectionMilestones } from "@/hooks/use-collection-milestones";
import { CollectionItemWithDetails } from "@shared/schema";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

interface AchievementShowcaseProps {
  collection: CollectionItemWithDetails[];
  className?: string;
}

// All possible milestones that can be achieved
const ALL_MILESTONES: MilestoneType[] = [
  // Collection size milestones
  {
    id: 'collection_size_5',
    type: 'collection_size',
    value: 5,
    threshold: 5,
    icon: 'trophy',
    title: 'Starting Collector',
    description: 'You\'ve added 5 sets to your collection!'
  },
  {
    id: 'collection_size_10',
    type: 'collection_size',
    value: 10,
    threshold: 10,
    icon: 'trophy',
    title: 'Collector Apprentice',
    description: 'Your collection is growing! 10 sets and counting.'
  },
  {
    id: 'collection_size_25',
    type: 'collection_size',
    value: 25,
    threshold: 25,
    icon: 'trophy',
    title: 'Dedicated Collector',
    description: 'With 25 sets, you\'re becoming a serious collector!'
  },
  {
    id: 'collection_size_50',
    type: 'collection_size',
    value: 50,
    threshold: 50,
    icon: 'trophy',
    title: 'Master Collector',
    description: 'Impressive! Your collection has reached 50 sets!'
  },
  {
    id: 'collection_size_100',
    type: 'collection_size',
    value: 100,
    threshold: 100,
    icon: 'trophy',
    title: 'LEGO Legend',
    description: 'Amazing achievement! You\'ve collected 100 sets!'
  },
  
  // Value milestones
  {
    id: 'collection_value_500',
    type: 'value',
    value: '$500',
    threshold: 500,
    icon: 'trending',
    title: 'Starter Portfolio',
    description: 'Your collection value has reached $500!'
  },
  {
    id: 'collection_value_1000',
    type: 'value',
    value: '$1,000',
    threshold: 1000,
    icon: 'trending',
    title: 'Growing Investment',
    description: 'Your collection is now worth $1,000!'
  },
  {
    id: 'collection_value_5000',
    type: 'value',
    value: '$5,000',
    threshold: 5000,
    icon: 'trending',
    title: 'Valuable Collection',
    description: 'Your collection has grown to an impressive $5,000!'
  },
  {
    id: 'collection_value_10000',
    type: 'value',
    value: '$10,000',
    threshold: 10000,
    icon: 'trending',
    title: 'Premium Portfolio',
    description: 'Congratulations! Your collection is now valued at $10,000!'
  },
  
  // ROI milestones
  {
    id: 'roi_10',
    type: 'roi',
    value: '10%',
    threshold: 10,
    icon: 'zap',
    title: 'Growing Returns',
    description: 'Your collection has appreciated 10% since purchase!'
  },
  {
    id: 'roi_25',
    type: 'roi',
    value: '25%',
    threshold: 25,
    icon: 'zap',
    title: 'Smart Investor',
    description: 'Your collection has grown 25% in value!'
  },
  {
    id: 'roi_50',
    type: 'roi',
    value: '50%',
    threshold: 50,
    icon: 'zap',
    title: 'Investment Guru',
    description: 'Your collection has increased by 50% in value!'
  },
  {
    id: 'roi_100',
    type: 'roi',
    value: '100%',
    threshold: 100,
    icon: 'zap',
    title: 'LEGO Investment Master',
    description: 'Your collection has doubled in value since purchase!'
  },
  
  // Rarity milestones
  {
    id: 'rarity_1',
    type: 'rarity',
    value: '1 Rare',
    threshold: 1,
    icon: 'award',
    title: 'Rare Find',
    description: 'You\'ve added your first retired set to your collection!'
  },
  {
    id: 'rarity_5',
    type: 'rarity',
    value: '5 Rare',
    threshold: 5,
    icon: 'award',
    title: 'Rare Collector',
    description: 'You now own 5 retired LEGO sets!'
  },
  {
    id: 'rarity_10',
    type: 'rarity',
    value: '10 Rare',
    threshold: 10,
    icon: 'award',
    title: 'Vintage Enthusiast',
    description: 'You\'ve collected 10 retired LEGO sets!'
  },
  
  // Theme milestones - hardcoded for demo purposes
  {
    id: 'theme_complete_star_wars',
    type: 'theme_complete',
    value: 'Star Wars',
    threshold: 'Any',
    icon: 'star',
    title: 'Star Wars Theme Collector',
    description: 'You\'ve completed a Star Wars theme collection!'
  },
  {
    id: 'theme_complete_harry_potter',
    type: 'theme_complete',
    value: 'Harry Potter',
    threshold: 'Any',
    icon: 'star',
    title: 'Harry Potter Theme Collector',
    description: 'You\'ve completed a Harry Potter theme collection!'
  },
];

export function AchievementShowcase({ collection, className }: AchievementShowcaseProps) {
  const { achievedMilestones } = useCollectionMilestones(collection);
  
  // Filter badges by category
  const collectionBadges = ALL_MILESTONES.filter(m => m.type === 'collection_size');
  const valueBadges = ALL_MILESTONES.filter(m => m.type === 'value');
  const roiBadges = ALL_MILESTONES.filter(m => m.type === 'roi');
  const rarityBadges = ALL_MILESTONES.filter(m => m.type === 'rarity');
  const themeBadges = ALL_MILESTONES.filter(m => m.type === 'theme_complete');
  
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
              {ALL_MILESTONES.map(milestone => (
                <AchievementBadge
                  key={milestone.id}
                  id={milestone.id}
                  type={milestone.type}
                  title={milestone.title}
                  description={milestone.description}
                  value={milestone.value}
                  unlocked={achievedMilestones.includes(milestone.id)}
                />
              ))}
            </div>
          </TabsContent>
          
          <TabsContent value="collection">
            <div className="grid grid-cols-4 sm:grid-cols-5 gap-2">
              {collectionBadges.map(milestone => (
                <AchievementBadge
                  key={milestone.id}
                  id={milestone.id}
                  type={milestone.type}
                  title={milestone.title}
                  description={milestone.description}
                  value={milestone.value}
                  unlocked={achievedMilestones.includes(milestone.id)}
                />
              ))}
            </div>
          </TabsContent>
          
          <TabsContent value="value">
            <div className="grid grid-cols-4 sm:grid-cols-5 gap-2">
              {valueBadges.map(milestone => (
                <AchievementBadge
                  key={milestone.id}
                  id={milestone.id}
                  type={milestone.type}
                  title={milestone.title}
                  description={milestone.description}
                  value={milestone.value}
                  unlocked={achievedMilestones.includes(milestone.id)}
                />
              ))}
            </div>
          </TabsContent>
          
          <TabsContent value="roi">
            <div className="grid grid-cols-4 sm:grid-cols-5 gap-2">
              {roiBadges.map(milestone => (
                <AchievementBadge
                  key={milestone.id}
                  id={milestone.id}
                  type={milestone.type}
                  title={milestone.title}
                  description={milestone.description}
                  value={milestone.value}
                  unlocked={achievedMilestones.includes(milestone.id)}
                />
              ))}
            </div>
          </TabsContent>
          
          <TabsContent value="rarity">
            <div className="grid grid-cols-4 sm:grid-cols-5 gap-2">
              {rarityBadges.map(milestone => (
                <AchievementBadge
                  key={milestone.id}
                  id={milestone.id}
                  type={milestone.type}
                  title={milestone.title}
                  description={milestone.description}
                  value={milestone.value}
                  unlocked={achievedMilestones.includes(milestone.id)}
                />
              ))}
            </div>
          </TabsContent>
          
          <TabsContent value="themes">
            <div className="grid grid-cols-4 sm:grid-cols-5 gap-2">
              {themeBadges.map(milestone => (
                <AchievementBadge
                  key={milestone.id}
                  id={milestone.id}
                  type={milestone.type}
                  title={milestone.title}
                  description={milestone.description}
                  value={milestone.value}
                  unlocked={achievedMilestones.includes(milestone.id)}
                />
              ))}
            </div>
          </TabsContent>
        </Tabs>
      </CardContent>
    </Card>
  );
}