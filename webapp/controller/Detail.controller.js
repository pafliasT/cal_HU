sap.ui.define([
    "./BaseController",
    "sap/ui/model/json/JSONModel",
    "../model/formatter",
    "sap/m/Dialog",
	"sap/m/Button",
    "sap/m/Switch",
    "sap/m/Label",
    "sap/m/Input",
    "sap/m/StepInput",
    "sap/m/MessageToast",
    'sap/m/MessageBox',
	"sap/m/Text",
	"sap/m/TextArea",
    "sap/m/library"
], function (BaseController, JSONModel, formatter, Dialog, Button, Switch, Label, Input, StepInput, MessageToast, MessageBox, Text, TextArea, mobileLibrary) {
    "use strict";

    // shortcut for sap.m.URLHelper
    var URLHelper = mobileLibrary.URLHelper;

 	// shortcut for sap.m.ButtonType
     var ButtonType = mobileLibrary.ButtonType;

     // shortcut for sap.m.DialogType
     var DialogType = mobileLibrary.DialogType;

    return BaseController.extend("zfpp_snr_hu.controller.Detail", {

        formatter: formatter,

        /* =========================================================== */
        /* lifecycle methods                                           */
        /* =========================================================== */

        onInit: function () {
            // Model used to manipulate control states. The chosen values make sure,
            // detail page is busy indication immediately so there is no break in
            // between the busy indication for loading the view's meta data
            var oViewModel = new JSONModel({
                busy : false,
                delay : 0,
                lineItemListTitle : this.getResourceBundle().getText("detailLineItemTableHeading")
            });

            this.getRouter().getRoute("object").attachPatternMatched(this._onObjectMatched, this);

            this.setModel(oViewModel, "detailView");

            this.getOwnerComponent().getModel().metadataLoaded().then(this._onMetadataLoaded.bind(this));
        },

        /* =========================================================== */
        /* event handlers                                              */
        /* =========================================================== */

        /**
         * Event handler when the share by E-Mail button has been clicked
         * @public
         */
        onSendEmailPress: function () {
            var oViewModel = this.getModel("detailView");

            URLHelper.triggerEmail(
                null,
                oViewModel.getProperty("/shareSendEmailSubject"),
                oViewModel.getProperty("/shareSendEmailMessage")
            );
        },

        
        /**
         * Updates the item count within the line item table's header
         * @param {object} oEvent an event containing the total number of items in the list
         * @private
         */
        onListUpdateFinished: function (oEvent) {
            var sTitle,
                iTotalItems = oEvent.getParameter("total"),
                oViewModel = this.getModel("detailView");

            // only update the counter if the length is final
            if (this.byId("lineItemsList").getBinding("items").isLengthFinal()) {
                if (iTotalItems) {
                    sTitle = this.getResourceBundle().getText("detailLineItemTableHeadingCount", [iTotalItems]);
                } else {
                    //Display 'Line Items' instead of 'Line items (0)'
                    sTitle = this.getResourceBundle().getText("detailLineItemTableHeading");
                }
                oViewModel.setProperty("/lineItemListTitle", sTitle);
            }
        },

        /* =========================================================== */
        /* begin: internal methods                                     */
        /* =========================================================== */

        /**
         * Binds the view to the object path and expands the aggregated line items.
         * @function
         * @param {sap.ui.base.Event} oEvent pattern match event in route 'object'
         * @private
         */
        _onObjectMatched: function (oEvent) {
            var sObjectId =  oEvent.getParameter("arguments").objectId;
            this.getModel("appView").setProperty("/layout", "TwoColumnsMidExpanded");
            this.getModel().metadataLoaded().then( function() {
                var sObjectPath = this.getModel().createKey("HUHdrSet", {
                    Huident:  sObjectId
                });
                this._bindView("/" + sObjectPath);
            }.bind(this));
        },

        /**
         * Binds the view to the object path. Makes sure that detail view displays
         * a busy indicator while data for the corresponding element binding is loaded.
         * @function
         * @param {string} sObjectPath path to the object to be bound to the view.
         * @private
         */
        _bindView: function (sObjectPath) {
            // Set busy indicator during view binding
            var oViewModel = this.getModel("detailView");

            // If the view was not bound yet its not busy, only if the binding requests data it is set to busy again
            oViewModel.setProperty("/busy", false);

            this.getView().bindElement({
                path : sObjectPath,
                events: {
                    change : this._onBindingChange.bind(this),
                    dataRequested : function () {
                        oViewModel.setProperty("/busy", true);
                    },
                    dataReceived: function () {
                        oViewModel.setProperty("/busy", false);
                    }
                }
            });
        },
        onPress: function () {
            var that = this;
            if (!this.oSubmitDialog) {
				this.oSubmitDialog = new Dialog({
					type: DialogType.Message,
					title: "Transfer",
					content: [
                        new Label({
							text: "Process type",
							labelFor: "ProcType_d"
						}),
                        new Input({
                            maxLength: 4,
                            id: "ProcType_d",
                            value: "3040",
                            placeholder: "Insert process type e.g. 3040",
                        }),
                        new Label({
							text: "Destination BIN",
							labelFor: "DestBIN_d"
						}),
                        new Input({
                            maxLength: 20,
                            id: "DestBIN_d",
                            placeholder: "Insert destination BIN",
                            liveChange: function (oEvent) {
								var sText = oEvent.getParameter("value");
								this.oSubmitDialog.getBeginButton().setEnabled(sText.length > 0);
							}.bind(this)
                        }),
                        new Label({
							text: "Destination HU",
							labelFor: "DestHU_d"
						}),
                        new Input({
                            maxLength: 20,
                            id: "DestHU_d",
                            valueHelpRequest: function (oEvent) {
                                var oView = that.getView();
                                var oDialog = oView.byId("helloDialog");
                                var urlOdata = '/sap/opu/odata/sap/ZPICKLIST_PAPER_SRV';
                                var oDataModel = new sap.ui.model.odata.ODataModel(urlOdata, true);
                                var oModel = new JSONModel();
                                var filters = new Array();
                                var filter = new sap.ui.model.Filter("VLPLA", sap.ui.model.FilterOperator.EQ, "CAPACITY");
                                filters.push(filter);
                                var oContext = that.byId("lineItemsList").getBinding("items").oContext;
                                var filter = new sap.ui.model.Filter("VLENR", sap.ui.model.FilterOperator.EQ, oContext.getProperty("Huident"));
                                filters.push(filter);
                                if (!oDialog) {
                                     // create dialog via fragment factory
                                   oDialog = sap.ui.xmlfragment(oView.getId(), "zfpp_snr_hu.view.ViewHUDialog");
                                   oView.addDependent(oDialog);
                                   oDialog.attachConfirm(that.handleClose);
                                }
                                
                                oDataModel.read("/SourceHUVH", {filters: filters,
                                        success: function(oData, response) {
                                            oModel.setData(oData.results);
                                            oView.setModel(oModel, "info");
                                         },
                                      error: function(oError) { 
                                         console.log(oError);
                                      } 
                                     });
                                oDialog.open();
                                },
                            showValueHelp: true,
                            placeholder: "Insert destination HU",
                            liveChange: function (oEvent) {
								var sText = oEvent.getParameter("value");
								this.oSubmitDialog.getBeginButton().setEnabled(sText.length > 0);
							}.bind(this)
                        }),
                        new Label({
							text: "Quantity",
							labelFor: "qty",
                            visible: false
						}),
                        new StepInput({
                            step: 1,
                            displayValuePrecision: 3,
                            min: 1,
                            id: "qty",
                            visible: false
                        }),
                        new Label({
							text: "Unit of measure",
							labelFor: "Uom"
						}),
                        new Input({
                            maxLength: 3,
                            id: "Uom"
                        }),    
					],
					beginButton: new Button({
						type: ButtonType.Emphasized,
						text: "Save",
						enabled: false,
						press: function (oEvent) {
                            var oEntry = {};
                            oEntry.Movement = {}; 
                            var oCore = sap.ui.getCore();
                            var oContext = this.byId("lineItemsList").getBinding("items").oContext;
                            oEntry.Huident = oContext.getProperty("Huident");
                            oEntry.Lgnum = oContext.getProperty("Lgnum");
							oEntry.Movement.Nlpla = oCore.byId("DestBIN_d").getValue();
                            oEntry.Movement.Procty = oCore.byId("ProcType_d").getValue();
                            oEntry.Movement.Nlenr = oCore.byId("DestHU_d").getValue();
                            //Get item data if selected
                            var oSelItem = this.getView().byId('lineItemsList').getSelectedItem();
			                if(oSelItem != null){ 
                            oEntry.Movement.Quan = oCore.byId("qty").getValue();
                            oEntry.Movement.Meins = oCore.byId("Uom").getValue();
                            oEntry.Movement.GuidStock = oSelItem.getBindingContext().getObject().GuidStock;
                            }
                            //Pass the data to the ODATA model
                            var odataModel = new sap.ui.model.odata.ODataModel(oContext.oModel.sServiceUrl,false);
                            odataModel.update(oContext.sPath,oEntry,null,function(){ 
								MessageToast.show('HU moved in: ' + oEntry.Movement.Nlpla + oEntry.Movement.Nlenr);
								},function(error){
									var varerrxml = jQuery.parseXML(error.response.body);
									var oXMLMsg = varerrxml.querySelector("message");
									MessageBox.error(oXMLMsg.textContent);
								});
                                this.oSubmitDialog.close();
                                this.oSubmitDialog.destroy();
                                this.oSubmitDialog=null;
						}.bind(this)
					}),
					endButton: new Button({
						text: "Cancel",
						press: function () {
							this.oSubmitDialog.close();
                            this.oSubmitDialog.destroy();
                            this.oSubmitDialog=null;

						}.bind(this)
					})
				});
			}
            var oList = this.getView().byId('lineItemsList');
			if(oList.getSelectedItem() != null){ 
            var oContent = this.oSubmitDialog.getContent();
            oContent[9].setValue(oList.getSelectedItem().getBindingContext().getObject().Meins);
			for (let i = 6; i < 10; i++ ) {
            oContent[i].setVisible();
            }
        }
			this.oSubmitDialog.open();
        },
        onPress_s: function () {
            if (!this.oSubmitDialog_s) {
				this.oSubmitDialog_s = new Dialog({
					type: DialogType.Message,
                    initialFocus: "qty_s",
					title: "Split",

					content: [
                        new Label({
							text: "Quantity",
							labelFor: "qty_s",
                            visible: true
						}),
                        new Input({
                            placeholder: 99,
                            type: "Number",
                            id: "qty_s",
                            visible: true
                        }),
                        new Label({
							text: "Destination BIN/HU",
							labelFor: "DestBIN_s"
						}),
                        new Input({
                            maxLength: 20,
                            id: "DestBIN_s",
                            placeholder: "Insert destination BIN/HU"
                        }),
                        new Label({
							text: "Print new HU",
							labelFor: "print_d"
						}),
                        new Switch({
                            id: "print_d",
                            state: true,
                            customTextOn: "Yes",
                            customTextOff: "No",
                        }),
                        new Label({
							text: "Reprint source HU",
							labelFor: "print_s"
						}),
                        new Switch({
                            id: "print_s",
                            state: false,
                            customTextOn: "Yes",
                            customTextOff: "No",
                        }),
					],
					beginButton: new Button({
						type: ButtonType.Emphasized,
						text: "Save",
						enabled: true,
						press: function (oEvent) {
                            var oEntry = {};
                            var oEntryHU = {};
                            var oEntryP = {};
                            var Pallet;
                            oEntry.Movement = {}; 
                            oEntryP.Movement = {}; 
                            var odataModelHU = new sap.ui.model.odata.ODataModel("/sap/opu/odata/sap/ZPACK_OUTBDLV_SRV/",false);
                            var odataModelHUp = new sap.ui.model.odata.ODataModel("/sap/opu/odata/scwm/PACK_OUTBDLV_SRV/",false);
                            var oCore = sap.ui.getCore();
                            var oContext = this.byId("lineItemsList").getBinding("items").oContext;
                            oCore.byId("qty_s").selectText(0, oCore.byId("qty_s").getValue().length);
                            oEntryHU.Lgnum = oContext.getProperty("Lgnum");
                            oEntryHU.Workstation = "Y999";
                            oEntryHU.Packmat = oContext.getProperty("Pkmat");
                            if (oCore.byId("DestBIN_s").getValue().length < 20) {
                            oEntryHU.Bin = oCore.byId("DestBIN_s").getValue();
                            if (oEntryHU.Bin != null && oEntryHU.Bin != "") {
                                Pallet = 'BIN';
                            }
                            } else {
                                Pallet = oCore.byId("DestBIN_s").getValue();
                            }
                            if (oEntryHU.Bin == null || oEntryHU.Bin == "") {
                                oEntryHU.Bin = oContext.getProperty("Lgpla");
                            }
                            oEntryHU.HuId = oContext.getProperty("Huident");
                            odataModelHU.create("HUSet",oEntryHU,null,function(success){ 
								oEntry.Movement.Nlenr = success.HuId;
                                if (Pallet == null && success.Docno != null && Pallet != 'BIN') {
                                    Pallet = success.Docno;
                                }
								},function(error){
									var varerrxml = jQuery.parseXML(error.response.body);
									var oXMLMsg = varerrxml.querySelector("message");
									MessageBox.error(oXMLMsg.textContent);
								});
//                                if (Pallet != null && Pallet != 'BIN') {
//                                    oEntryP.Huident= oEntry.Movement.Nlenr;
//                                    oEntryP.Lgnum = oContext.getProperty("Lgnum");
//                                    oEntryP.Movement.Nlenr = Pallet;
//                                    oEntryP.Movement.Procty = "3040";
//                                    var odataModelP = new sap.ui.model.odata.ODataModel(oContext.oModel.sServiceUrl,false);
//                                    odataModelP.update(oContext.sPath,oEntryP,null,function(){ 
//                                        },function(error){
//                                            var varerrxml = jQuery.parseXML(error.response.body);
//                                            var oXMLMsg = varerrxml.querySelector("message");
//                                            MessageBox.error(oXMLMsg.textContent);
//                                        });    
//                                }
                            oEntry.Huident = oContext.getProperty("Huident");
                            oEntry.Lgnum = oContext.getProperty("Lgnum");
//							oEntry.Movement.Nlpla = oCore.byId("DestBIN_d").getValue();
                            oEntry.Movement.Procty = "3040";
//                          oEntry.Movement.Nlenr = oCore.byId("DestHU_d").getValue();
                            //Get item data if selected
                            var oSelItem = this.getView().byId('lineItemsList').getSelectedItem();
			                if(oSelItem != null){ 
                            oEntry.Movement.Quan = oCore.byId("qty_s").getValue();
                            if (oEntry.Movement.Quan == null || oEntry.Movement.Quan == "") {
                                oEntry.Movement.Quan = oSelItem.getBindingContext().getObject().Quan;
                            }
                            oEntry.Movement.Meins = oSelItem.getBindingContext().getObject().Meins;
                            oEntry.Movement.GuidStock = oSelItem.getBindingContext().getObject().GuidStock;
                            }
                            //Pass the data to the ODATA model
                            var odataModel = new sap.ui.model.odata.ODataModel(oContext.oModel.sServiceUrl,false);
                            var that = this;
                            odataModel.update(oContext.sPath,oEntry,null,function(){ 
								MessageBox.show('HU moved in: ' + oEntry.Movement.Nlenr);
                                if (Pallet != null && Pallet != 'BIN' && Pallet != "") {
                                    oEntryP.Huident= oEntry.Movement.Nlenr;
                                    oEntryP.Lgnum = oContext.getProperty("Lgnum");
                                    oEntryP.Movement.Nlenr = Pallet;
                                    oEntryP.Movement.Procty = "3040";
                                    var odataModelP = new sap.ui.model.odata.ODataModel(oContext.oModel.sServiceUrl,false);
                                    odataModelP.update(oContext.sPath,oEntryP,null,function(){ 
                                        },function(error){
                                            var varerrxml = jQuery.parseXML(error.response.body);
                                            var oXMLMsg = varerrxml.querySelector("message");
                                            MessageBox.error(oXMLMsg.textContent);
                                        });    
                                }
                                 if (oCore.byId("print_d").getState() == true) {
                                odataModelHUp.callFunction("/Print", // function import name
                                    "POST", // http method
                                    { "Bin" : oEntryHU.Bin,
                                      "Lgnum" : oEntry.Lgnum,
                                      "HUId" : oEntry.Movement.Nlenr,
                                      "Workstation" : oEntryHU.Workstation }, // function import parameters
                                      null,        
                                      null,
                                      null);
                                }
                                if (oCore.byId("print_s").getState() == true) {
                                odataModelHUp.callFunction("/Print", // function import name
                                    "POST", // http method
                                    { "Bin" : oEntryHU.Bin,
                                      "Lgnum" : oEntry.Lgnum,
                                      "HUId" : oEntry.Huident,
                                      "Workstation" : oEntryHU.Workstation  }, // function import parameters
                                      null,        
                                      null,
                                      null);
                                }
                                that.getRouter().navTo("list");
                                var myLocation = location;
                                myLocation.reload();
								},function(error){
									var varerrxml = jQuery.parseXML(error.response.body);
									var oXMLMsg = varerrxml.querySelector("message");
									MessageBox.error(oXMLMsg.textContent);
								});
            
                                this.oSubmitDialog_s.close();
                                this.oSubmitDialog_s.destroy();
                                this.oSubmitDialog_s=null;
						}.bind(this)
					}),
					endButton: new Button({
						text: "Cancel",
						press: function () {
							this.oSubmitDialog_s.close();
                            this.oSubmitDialog_s.destroy();
                            this.oSubmitDialog_s=null;

						}.bind(this)
					})
				});
			}
            var oList = this.getView().byId('lineItemsList');
			if(oList.getSelectedItem() != null){ 
            this.oSubmitDialog_s.getContent()[1].setValue(oList.getSelectedItem().getBindingContext().getObject().Quan);
            } else {
                oList.setSelectedItem(oList.getItems()[0],true);
 //               this.oSubmitDialog_s.getContent()[1].setValue(oList.getItems()[0].getBindingContext().getObject().Quan);
 var oNumberFormat = sap.ui.core.format.NumberFormat.getFloatInstance({
    maxFractionDigits: 3,
    minFractionDigits: 3,
    groupingEnabled: false
});
var sValue = oNumberFormat.format(oList.getItems()[0].getBindingContext().getObject().Quan);          
 sap.ui.getCore().byId("qty_s").setPlaceholder(sValue);
}

this.oSubmitDialog_s.open();
        },
        onPress_m: function () {
            if (!this.oSubmitDialog_m) {
				this.oSubmitDialog_m = new Dialog({
					type: DialogType.Message,
					title: "Post change",
					content: [
                        new Label({
							text: "Material code",
							labelFor: "Matcode_d"
						}),
                        new Input({
                            maxLength: 20,
                            id: "Matcode_d",
                            placeholder: "Insert new code for material",
                            liveChange: function (oEvent) {
								var sText = oEvent.getParameter("value");
								this.oSubmitDialog_m.getBeginButton().setEnabled(sText.length > 0);
                            }.bind(this)
                        }),
                        new Label({
							text: "New batch",
							labelFor: "Batch_d"
						}),
                        new Input({
                            maxLength: 20,
                            id: "Batch_d",
                            placeholder: "Insert new batch",
                            liveChange: function (oEvent) {
								var sText = oEvent.getParameter("value");
								this.oSubmitDialog_m.getBeginButton().setEnabled(sText.length > 0);
							}.bind(this)
                        }),
                        new Label({
							text: "Stock type",
							labelFor: "Stocktype_d"
						}),
                        new Input({
                            maxLength: 2,
                            id: "Stocktype_d",
                            placeholder: "Insert stock type like F1, F3, etc..",
                            liveChange: function (oEvent) {
								var sText = oEvent.getParameter("value");
								this.oSubmitDialog_m.getBeginButton().setEnabled(sText.length > 0);
							}.bind(this)
                        }),
					],
					beginButton: new Button({
						type: ButtonType.Emphasized,
						text: "Save",
						enabled: false,
						press: function (oEvent) {
                            var oEntry = {};
                            oEntry.Transfer = {}; 
                            var oCore = sap.ui.getCore();
                            var oContext = this.byId("lineItemsList").getBinding("items").oContext;
                            oEntry.Huident = oContext.getProperty("Huident");
                            oEntry.Lgnum = oContext.getProperty("Lgnum");
							oEntry.Transfer.Matnr = oCore.byId("Matcode_d").getValue();
                            oEntry.Transfer.Charg = oCore.byId("Batch_d").getValue();
                            oEntry.Transfer.Stctp = oCore.byId("Stocktype_d").getValue();
                            //Pass the data to the ODATA model
                            var odataModel = new sap.ui.model.odata.ODataModel(oContext.oModel.sServiceUrl,false);
                            odataModel.update(oContext.sPath,oEntry,null,function(){ 
								MessageToast.show('HU changed');
								},function(error){
									var varerrxml = jQuery.parseXML(error.response.body);
									var oXMLMsg = varerrxml.querySelector("message");
									MessageBox.error(oXMLMsg.textContent);
								});
                                this.oSubmitDialog_m.close();
                                this.oSubmitDialog_m.destroy();
                                this.oSubmitDialog_m=null;
						}.bind(this)
					}),
					endButton: new Button({
						text: "Cancel",
						press: function () {
							this.oSubmitDialog_m.close();
                            this.oSubmitDialog_m.destroy();
                            this.oSubmitDialog_m=null;
						}.bind(this)
					})
				});
			}

			this.oSubmitDialog_m.open();
        },      
        _onBindingChange: function () {
            var oView = this.getView(),
                oElementBinding = oView.getElementBinding();

            // No data for the binding
            if (!oElementBinding.getBoundContext()) {
                this.getRouter().getTargets().display("detailObjectNotFound");
                // if object could not be found, the selection in the list
                // does not make sense anymore.
                this.getOwnerComponent().oListSelector.clearListListSelection();
                return;
            }

            var sPath = oElementBinding.getPath(),
                oResourceBundle = this.getResourceBundle(),
                oObject = oView.getModel().getObject(sPath),
                sObjectId = oObject.Huident,
                sObjectName = oObject.Huident,
                oViewModel = this.getModel("detailView");

            this.getOwnerComponent().oListSelector.selectAListItem(sPath);

            oViewModel.setProperty("/shareSendEmailSubject",
                oResourceBundle.getText("shareSendEmailObjectSubject", [sObjectId]));
            oViewModel.setProperty("/shareSendEmailMessage",
                oResourceBundle.getText("shareSendEmailObjectMessage", [sObjectName, sObjectId, location.href]));
        },

        _onMetadataLoaded: function () {
            // Store original busy indicator delay for the detail view
            var iOriginalViewBusyDelay = this.getView().getBusyIndicatorDelay(),
                oViewModel = this.getModel("detailView"),
                oLineItemTable = this.byId("lineItemsList"),
                iOriginalLineItemTableBusyDelay = oLineItemTable.getBusyIndicatorDelay();

            // Make sure busy indicator is displayed immediately when
            // detail view is displayed for the first time
            oViewModel.setProperty("/delay", 0);
            oViewModel.setProperty("/lineItemTableDelay", 0);

            oLineItemTable.attachEventOnce("updateFinished", function() {
                // Restore original busy indicator delay for line item table
                oViewModel.setProperty("/lineItemTableDelay", iOriginalLineItemTableBusyDelay);
            });

            // Binding the view will set it to not busy - so the view is always busy if it is not bound
            oViewModel.setProperty("/busy", true);
            // Restore original busy indicator delay for the detail view
            oViewModel.setProperty("/delay", iOriginalViewBusyDelay);
        },

        /**
         * Set the full screen mode to false and navigate to list page
         */
        onCloseDetailPress: function () {
            this.getModel("appView").setProperty("/actionButtonsInfo/midColumn/fullScreen", false);
            // No item should be selected on list after detail page is closed
            //this.getOwnerComponent().oListSelector.clearListListSelection();
            this.getRouter().navTo("list");
        },

        /**
         * Toggle between full and non full screen mode.
         */
        toggleFullScreen: function () {
            var bFullScreen = this.getModel("appView").getProperty("/actionButtonsInfo/midColumn/fullScreen");
            this.getModel("appView").setProperty("/actionButtonsInfo/midColumn/fullScreen", !bFullScreen);
            if (!bFullScreen) {
                // store current layout and go full screen
                this.getModel("appView").setProperty("/previousLayout", this.getModel("appView").getProperty("/layout"));
                this.getModel("appView").setProperty("/layout", "MidColumnFullScreen");
            } else {
                // reset to previous layout
                this.getModel("appView").setProperty("/layout",  this.getModel("appView").getProperty("/previousLayout"));
            }
        },
        wait: function(ms){
            var start = new Date().getTime();
            var end = start;
            while(end < start + ms) {
              end = new Date().getTime();
                  }
             },
    });

});