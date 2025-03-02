import { useState, useEffect } from 'react';
import { CollectionItemWithDetails } from '@shared/schema';

export type MilestoneType = {
  id: string;
  type: "collection_size" | "value" | "roi" | "rarity" | "theme_complete";
  value: number | string;
  threshold: number | string;
  icon: "trophy" | "star" | "award" | "trending" | "zap";
  title: string;
  description: string;
  progress?: number; // Progress percentage (0-100)
  nearCompletion?: boolean; // Whether the user is close to achieving this milestone
};

// All possible milestones that can be achieved
export const ALL_MILESTONES: MilestoneType[] = [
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

// Storage key for persisting achieved milestones
const STORAGE_KEY = 'bricktrax_achieved_milestones';

/**
 * Hook that tracks collection milestones and notifies when they are reached
 */
export function useCollectionMilestones(collection: CollectionItemWithDetails[]) {
  const [latestMilestone, setLatestMilestone] = useState<MilestoneType | null>(null);
  const [milestonesWithProgress, setMilestonesWithProgress] = useState<MilestoneType[]>([]);
  
  // Load previously achieved milestones from localStorage
  const [achievedMilestones, setAchievedMilestones] = useState<Set<string>>(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      return stored ? new Set(JSON.parse(stored)) : new Set();
    } catch (e) {
      console.error('Failed to load achieved milestones from localStorage:', e);
      return new Set();
    }
  });
  
  const clearLatestMilestone = () => setLatestMilestone(null);
  
  // Function to reset all milestone data (for testing purposes)
  const resetMilestones = () => {
    setAchievedMilestones(new Set());
    setLatestMilestone(null);
    setMilestonesWithProgress([]);
    localStorage.removeItem(STORAGE_KEY);
  };

  useEffect(() => {
    if (!collection.length) return;
    
    // Calculate collection metrics
    const collectionSize = collection.length;
    const totalValue = collection.reduce((sum, item) => sum + item.legoSet.currentValue, 0);
    const totalPurchasePrice = collection.reduce((sum, item) => sum + item.purchasePrice, 0);
    const averageROI = totalPurchasePrice > 0 
      ? ((totalValue - totalPurchasePrice) / totalPurchasePrice) * 100 
      : 0;
    
    // Check for retired sets
    const retiredSets = collection.filter(item => item.legoSet.isRetired).length;
    
    // Get unique themes
    const themes = new Set(collection.map(item => item.legoSet.theme));
    
    // Define milestone thresholds
    const milestones: MilestoneType[] = [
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
        value: '1 Rare Set',
        threshold: 1,
        icon: 'award',
        title: 'Rare Find',
        description: 'You\'ve added your first retired set to your collection!'
      },
      {
        id: 'rarity_5',
        type: 'rarity',
        value: '5 Rare Sets',
        threshold: 5,
        icon: 'award',
        title: 'Rare Collector',
        description: 'You now own 5 retired LEGO sets!'
      },
      {
        id: 'rarity_10',
        type: 'rarity',
        value: '10 Rare Sets',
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
    
    // Calculate progress for each milestone
    const milestonesWithProgressData = milestones.map(milestone => {
      // Skip already achieved milestones
      if (achievedMilestones.has(milestone.id)) {
        return { ...milestone, progress: 100 };
      }
      
      let progress = 0;
      let nearCompletion = false;
      
      // Calculate progress based on milestone type
      switch (milestone.type) {
        case 'collection_size': {
          const threshold = Number(milestone.threshold);
          progress = Math.min(Math.round((collectionSize / threshold) * 100), 99);
          nearCompletion = progress >= 80 && progress < 100;
          break;
        }
        
        case 'value': {
          const threshold = Number(milestone.threshold);
          progress = Math.min(Math.round((totalValue / threshold) * 100), 99);
          nearCompletion = progress >= 80 && progress < 100;
          break;
        }
        
        case 'roi': {
          const threshold = Number(milestone.threshold);
          progress = Math.min(Math.round((averageROI / threshold) * 100), 99);
          nearCompletion = progress >= 80 && progress < 100;
          break;
        }
        
        case 'rarity': {
          const threshold = Number(milestone.threshold);
          progress = Math.min(Math.round((retiredSets / threshold) * 100), 99);
          nearCompletion = progress >= 80 && progress < 100;
          break;
        }
        
        case 'theme_complete': {
          const theme = String(milestone.value);
          const hasThemeSets = Array.from(themes).includes(theme);
          // For theme milestones, we'll use a simplified approach
          progress = hasThemeSets ? 50 : 0;
          nearCompletion = hasThemeSets;
          break;
        }
      }
      
      return { ...milestone, progress, nearCompletion };
    });
    
    // Update milestones with progress data
    setMilestonesWithProgress(milestonesWithProgressData);
    
    // Check which milestones have been achieved but not yet celebrated
    const newlyAchievedMilestone = milestones.find(milestone => {
      // Skip already achieved milestones
      if (achievedMilestones.has(milestone.id)) {
        return false;
      }
      
      // Check if milestone is achieved based on its type
      switch (milestone.type) {
        case 'collection_size':
          return collectionSize >= Number(milestone.threshold);
          
        case 'value':
          return totalValue >= Number(milestone.threshold);
          
        case 'roi':
          return averageROI >= Number(milestone.threshold);
          
        case 'rarity':
          return retiredSets >= Number(milestone.threshold);
          
        case 'theme_complete':
          // This is simplified - in a real app, we would check if the user has a complete theme
          // For demo purposes, we'll consider it achieved if they have at least one set from the theme
          const theme = String(milestone.value);
          return Array.from(themes).includes(theme);
          
        default:
          return false;
      }
    });
    
    // If a new milestone is achieved, update state
    if (newlyAchievedMilestone) {
      setLatestMilestone(newlyAchievedMilestone);
      setAchievedMilestones(prev => {
        const newSet = new Set(prev);
        newSet.add(newlyAchievedMilestone.id);
        
        // Persist to localStorage
        try {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(Array.from(newSet)));
        } catch (e) {
          console.error('Failed to save achieved milestones to localStorage:', e);
        }
        
        return newSet;
      });
    }
  }, [collection, achievedMilestones]);
  
  return {
    latestMilestone,
    clearLatestMilestone,
    resetMilestones,
    achievedMilestones: Array.from(achievedMilestones),
    milestonesWithProgress
  };
}