import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { LegoLoadingAnimation } from "@/components/lego-loading-animation";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useState } from "react";
import { useToast } from "@/hooks/use-toast";
import { Palette, Zap, ArrowLeft } from "lucide-react";
import { useLocation } from "wouter";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Label } from "@/components/ui/label";
import { HexColorPicker } from "react-colorful";

export default function LoadingDemo() {
  const [location, navigate] = useLocation();
  const { toast } = useToast();
  const [size, setSize] = useState<"sm" | "md" | "lg">("md");
  const [text, setText] = useState("Loading...");
  const [color, setColor] = useState<string | undefined>(undefined);
  const [showColorPicker, setShowColorPicker] = useState(false);
  
  return (
    <div className="container max-w-6xl mx-auto p-4 sm:p-6">
      <div className="flex items-center mb-6">
        <Button variant="ghost" onClick={() => navigate("/")}>
          <ArrowLeft className="mr-2 h-4 w-4" />
          Back to Collection
        </Button>
      </div>
      
      <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
        <div className="md:col-span-8">
          <Card className="shadow-md border-0">
            <CardHeader>
              <CardTitle>LEGO Loading Animation</CardTitle>
              <CardDescription>A playful loading state with LEGO brick building animation</CardDescription>
            </CardHeader>
            
            <CardContent className="flex justify-center py-12 bg-neutral-50 rounded-md">
              <LegoLoadingAnimation 
                size={size} 
                text={text} 
                color={color}
              />
            </CardContent>
          </Card>
        </div>
        
        <div className="md:col-span-4">
          <Card className="shadow-md border-0">
            <CardHeader>
              <CardTitle>Customization</CardTitle>
              <CardDescription>Adjust the loading animation's appearance</CardDescription>
            </CardHeader>
            
            <CardContent className="space-y-6">
              <div className="space-y-2">
                <h3 className="text-sm font-medium">Animation Size</h3>
                <RadioGroup 
                  defaultValue="md" 
                  value={size}
                  onValueChange={(value) => setSize(value as "sm" | "md" | "lg")}
                  className="flex space-x-2"
                >
                  <div className="flex items-center space-x-1">
                    <RadioGroupItem value="sm" id="size-sm" />
                    <Label htmlFor="size-sm">Small</Label>
                  </div>
                  <div className="flex items-center space-x-1">
                    <RadioGroupItem value="md" id="size-md" />
                    <Label htmlFor="size-md">Medium</Label>
                  </div>
                  <div className="flex items-center space-x-1">
                    <RadioGroupItem value="lg" id="size-lg" />
                    <Label htmlFor="size-lg">Large</Label>
                  </div>
                </RadioGroup>
              </div>
              
              <div className="space-y-2">
                <h3 className="text-sm font-medium">Loading Text</h3>
                <Select 
                  value={text} 
                  onValueChange={setText}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select loading text" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Loading...">Loading...</SelectItem>
                    <SelectItem value="Building...">Building...</SelectItem>
                    <SelectItem value="Assembling bricks...">Assembling bricks...</SelectItem>
                    <SelectItem value="Preparing sets...">Preparing sets...</SelectItem>
                    <SelectItem value="">No text</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              
              <div className="space-y-2">
                <h3 className="text-sm font-medium">Color Options</h3>
                <div className="flex space-x-2">
                  <Button 
                    variant="outline" 
                    className="flex-1"
                    onClick={() => {
                      setColor(undefined);
                      setShowColorPicker(false);
                      toast({
                        title: "Random colors applied",
                        description: "Using the default LEGO colors",
                      });
                    }}
                  >
                    Random
                  </Button>
                  <Button 
                    variant="outline" 
                    className="flex-1"
                    onClick={() => setShowColorPicker(!showColorPicker)}
                  >
                    <Palette className="mr-2 h-4 w-4" />
                    Custom
                  </Button>
                </div>
                
                {showColorPicker && (
                  <div className="mt-4">
                    <HexColorPicker color={color || "#FF0000"} onChange={setColor} />
                    <div className="mt-2 text-xs text-neutral-500">
                      Selected color: {color || "None (using random)"}
                    </div>
                  </div>
                )}
              </div>
            </CardContent>
            
            <CardFooter>
              <Button 
                className="w-full" 
                variant="default"
                onClick={() => {
                  toast({
                    title: "Animation Settings Updated",
                    description: "Your customizations have been applied",
                  });
                }}
              >
                <Zap className="mr-2 h-4 w-4" />
                Apply Settings
              </Button>
            </CardFooter>
          </Card>
        </div>
      </div>
    </div>
  );
}